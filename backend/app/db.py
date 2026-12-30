import logging
import os
import re
from collections.abc import Generator
from pathlib import Path

from sqlalchemy import Connection, Engine, Table, create_engine, event, text
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from app.schemas.auth import USERNAME_PATTERN
from app.tenancy import Owned, Shareable, UserSession

# backend/laystra.db — sibling of pyproject.toml, not inside app/.
# Overridable via LAYSTRA_DB_PATH (Docker mounts a volume outside the image here).
_DEFAULT_DB_PATH = Path(__file__).resolve().parent.parent / "laystra.db"
DB_PATH = Path(os.environ.get("LAYSTRA_DB_PATH", _DEFAULT_DB_PATH))
DATABASE_URL = f"sqlite:///{DB_PATH}"

engine = create_engine(DATABASE_URL, connect_args={"check_same_thread": False})
SessionLocal = sessionmaker(bind=engine, class_=UserSession, autoflush=False, autocommit=False)


@event.listens_for(engine, "connect")
def _enable_sqlite_foreign_keys(dbapi_connection, connection_record) -> None:
    """SQLite ignores FK constraints unless enabled per-connection."""
    cursor = dbapi_connection.cursor()
    cursor.execute("PRAGMA foreign_keys=ON")
    cursor.close()


class Base(DeclarativeBase):
    pass


def init_db() -> None:
    """Create tables that don't exist yet. No migrations (Alembic) in Fase 1 — see MVP.md."""
    Base.metadata.create_all(bind=engine)
    _add_missing_columns()
    _backfill_muscle_groups()
    _backfill_workout_set_units()
    _backfill_workout_set_equipment()
    _give_data_an_owner()
    _share_exercises()
    _ensure_builtin_habit_index()
    _ensure_workout_set_indexes()
    _ensure_workout_client_id_index()


def _ensure_workout_set_indexes(target_engine: Engine | None = None) -> None:
    """SQLite no indexa las claves foráneas. Idempotente."""
    with (target_engine or engine).connect() as conn:
        for column in ("workout_id", "exercise_id"):
            conn.execute(
                text(f"CREATE INDEX IF NOT EXISTS ix_workout_sets_{column} ON workout_sets({column})")
            )
        conn.commit()


def _ensure_workout_client_id_index(target_engine: Engine | None = None) -> None:
    """Un client_id identifica un solo entreno del usuario (los NULL no chocan). Idempotente."""
    with (target_engine or engine).connect() as conn:
        conn.execute(
            text(
                "CREATE UNIQUE INDEX IF NOT EXISTS uq_workouts_user_client_id "
                "ON workouts(user_id, client_id)"
            )
        )
        conn.execute(text("DROP INDEX IF EXISTS uq_workouts_client_id"))  # anterior a los usuarios
        conn.commit()


def _ensure_builtin_habit_index(target_engine: Engine | None = None) -> None:
    """Índice único parcial sobre habits(user_id, kind) para water/steps. Idempotente. Si
    la BD ya tuviera duplicados la creación falla: se omite (no tumba el arranque)
    y ensure_builtin_habits sigue siendo tolerante; hay que deduplicar a mano."""
    with (target_engine or engine).connect() as conn:
        if not {row[1] for row in conn.execute(text("PRAGMA table_info(habits)"))}:
            return
        try:
            conn.execute(
                text(
                    "CREATE UNIQUE INDEX IF NOT EXISTS uq_habits_user_builtin_kind "
                    "ON habits(user_id, kind) WHERE kind IN ('water', 'steps')"
                )
            )
            conn.execute(text("DROP INDEX IF EXISTS uq_habits_builtin_kind"))  # anterior a los usuarios
            conn.commit()
        except Exception:  # IntegrityError por duplicados previos
            conn.rollback()
            logging.getLogger(__name__).warning(
                "uq_habits_user_builtin_kind not created: duplicate water/steps habits exist"
            )


# Ligero mecanismo de migración ad-hoc: este proyecto no usa Alembic, y
# Base.metadata.create_all() en SQLite crea tablas nuevas pero NUNCA añade
# columnas a tablas ya existentes. La DB de producción (laystra.db) tiene
# entrenos reales del usuario y no se puede resetear/recrear, así que cada vez
# que un modelo gana una columna nueva hace falta un ALTER TABLE idempotente
# como el de abajo. Comprobamos con PRAGMA table_info si la columna ya existe
# antes de intentar añadirla, para que esto sea seguro de ejecutar en cada
# arranque tanto en una DB nueva (create_all ya la crea con la columna) como
# en una DB antigua que aún no la tiene.
_COLUMNS_TO_ADD: dict[str, list[tuple[str, str]]] = {
    "routines": [("figure", "TEXT")],
    "routine_exercises": [("superset_group", "INTEGER")],
    "workout_sets": [
        ("superset_group", "INTEGER"),
        ("unit", "TEXT"),
        ("rest_seconds", "INTEGER"),
        ("is_warmup", "INTEGER NOT NULL DEFAULT 0"),
        ("is_drop", "INTEGER NOT NULL DEFAULT 0"),
        ("effort", "INTEGER"),
        ("target_reps", "INTEGER"),
        ("suggested_weight", "REAL"),
        ("equipment", "TEXT"),
        ("bw_extra", "REAL"),
    ],
    "exercises": [("muscle_group_primary", "TEXT"), ("equipment", "TEXT")],
    "workouts": [
        ("notes", "TEXT"),
        ("duration_seconds", "INTEGER"),
        ("client_id", "TEXT"),
        ("gym_id", "INTEGER REFERENCES gyms(id) ON DELETE SET NULL"),
    ],
}


def _add_missing_columns(target_engine: Engine | None = None) -> None:
    """target_engine es sobre todo para tests (apuntar a una DB temporal en
    lugar del engine de módulo); en producción siempre se llama sin argumento."""
    with (target_engine or engine).connect() as conn:
        for table, columns in _COLUMNS_TO_ADD.items():
            existing = {row[1] for row in conn.execute(text(f"PRAGMA table_info({table})"))}
            if not existing:
                # PRAGMA table_info devuelve vacío tanto si la tabla no existe como si
                # existe pero no tiene columnas (caso imposible en la práctica). Si la
                # clave en _COLUMNS_TO_ADD no corresponde a ninguna tabla real (typo,
                # tabla renombrada), saltarla en vez de intentar un ALTER TABLE que
                # fallaría con OperationalError y tumbaría el arranque de la app.
                continue
            for column_name, column_type in columns:
                if column_name not in existing:
                    conn.execute(text(f"ALTER TABLE {table} ADD COLUMN {column_name} {column_type}"))
        conn.commit()


# Backfill de la clasificación por grupo muscular contra ejercicios que ya
# existían antes de este campo (típicamente laystra.db en producción, con los
# 24 ejercicios reales del usuario ya insertados). No usa el ORM (Session)
# porque, igual que _add_missing_columns, tiene que poder correr contra un
# schema que puede no coincidir exactamente con los modelos actuales — usa SQL
# crudo sobre el mismo target_engine opcional para poder testearlo igual.
#
# Idempotencia: usa "muscle_group_primary era NULL antes de este UPDATE" como
# señal de "este ejercicio aún no se ha backfilleado". Tras la primera pasada
# que encuentra un match en el catálogo, la fila deja de ser NULL, así que
# pasadas siguientes no la vuelven a tocar ni duplican sus filas hijas en
# exercise_secondary_muscles. Un ejercicio cuyo nombre no está en el catálogo
# (p. ej. añadido a mano fuera de este backfill) se queda en NULL para
# siempre — comportamiento esperado, no un bug.
def _backfill_muscle_groups(target_engine: Engine | None = None) -> None:
    from app.muscle_taxonomy import EXERCISE_MUSCLE_GROUPS

    with (target_engine or engine).connect() as conn:
        existing = {row[1] for row in conn.execute(text("PRAGMA table_info(exercises)"))}
        if "muscle_group_primary" not in existing:
            # La tabla exercises no existe o _add_missing_columns todavía no ha
            # corrido en este engine (init_db() siempre la llama antes que a esta
            # función, pero nos protegemos igual si se invoca fuera de orden).
            return

        rows = conn.execute(
            text("SELECT id, name FROM exercises WHERE muscle_group_primary IS NULL")
        ).fetchall()
        for exercise_id, name in rows:
            match = EXERCISE_MUSCLE_GROUPS.get(name)
            if match is None:
                continue
            primary, secondaries = match
            conn.execute(
                text("UPDATE exercises SET muscle_group_primary = :primary WHERE id = :id"),
                {"primary": primary, "id": exercise_id},
            )
            for muscle in secondaries:
                conn.execute(
                    text(
                        "INSERT INTO exercise_secondary_muscles (exercise_id, muscle_group) "
                        "VALUES (:exercise_id, :muscle_group)"
                    ),
                    {"exercise_id": exercise_id, "muscle_group": muscle},
                )
        conn.commit()


def _backfill_workout_set_units(target_engine: Engine | None = None) -> None:
    """Copia Exercise.unit a WorkoutSet.unit para filas anteriores a la columna.
    Idempotente: solo toca unit IS NULL."""
    with (target_engine or engine).connect() as conn:
        ws_columns = {row[1] for row in conn.execute(text("PRAGMA table_info(workout_sets)"))}
        if "unit" not in ws_columns or "exercise_id" not in ws_columns:
            return
        tables = {
            row[0]
            for row in conn.execute(text("SELECT name FROM sqlite_master WHERE type='table'"))
        }
        if "exercises" not in tables:
            return
        conn.execute(
            text(
                """
                UPDATE workout_sets
                SET unit = COALESCE(
                    (SELECT unit FROM exercises WHERE exercises.id = workout_sets.exercise_id),
                    'kg'
                )
                WHERE unit IS NULL
                """
            )
        )
        conn.commit()


def _backfill_workout_set_equipment(target_engine: Engine | None = None) -> None:
    """Las series sin equipo heredan el de su ejercicio. En peso corporal no hay equipo.
    Idempotente: solo toca equipment IS NULL. El equipo de un ejercicio general lo pone el
    administrador, así que solo lo heredan sus entrenos."""
    with (target_engine or engine).connect() as conn:
        for table in ("workout_sets", "exercises"):
            columns = {row[1] for row in conn.execute(text(f"PRAGMA table_info({table})"))}
            if not {"unit", "equipment"} <= columns:
                return
        user_columns = {row[1] for row in conn.execute(text("PRAGMA table_info(users)"))}
        own = (
            """AND EXISTS (
                SELECT 1 FROM workouts JOIN exercises ON exercises.id = workout_sets.exercise_id
                WHERE workouts.id = workout_sets.workout_id AND (
                    exercises.user_id = workouts.user_id
                    OR workouts.user_id IN (SELECT id FROM users WHERE is_admin)
                )
            )"""
            if "is_admin" in user_columns
            else ""
        )
        conn.execute(
            text(
                f"""
                UPDATE workout_sets
                SET equipment = (SELECT equipment FROM exercises WHERE exercises.id = workout_sets.exercise_id)
                WHERE equipment IS NULL AND unit != 'bw' {own}
                """
            )
        )
        conn.commit()


# Su clave o su restricción única no incluía al usuario, y SQLite no sabe cambiarlas:
# se crean de nuevo y se copian las filas. Ninguna otra tabla las referencia.
_REBUILT_FOR_USERS = ("schedule_entries", "water_settings", "steps_days")


def _give_data_an_owner(target_engine: Engine | None = None) -> None:
    """Migración a varios usuarios: todo lo que no tiene dueño pasa a ser de
    LAYSTRA_LEGACY_USER (se crea sin contraseña si no existe). Todo o nada, e idempotente."""
    with (target_engine or engine).connect() as conn:
        # pysqlite no abre transacción para los ALTER/CREATE: hay que pedirla.
        conn.exec_driver_sql("BEGIN IMMEDIATE")
        try:
            pending = []
            for table in _owned_tables():
                columns = [row[1] for row in conn.exec_driver_sql(f"PRAGMA table_info({table.name})")]
                if columns and "user_id" not in columns:
                    pending.append((table, columns))
            if not pending:
                conn.rollback()
                return

            has_data = any(
                conn.exec_driver_sql(f"SELECT 1 FROM {table.name} LIMIT 1").first() for table, _ in pending
            )
            owner = _legacy_user_id(conn) if has_data else None
            for table, columns in pending:
                # Los ejercicios que ya había son los generales.
                new_owner = None if table.name == "exercises" else owner
                if table.name in _REBUILT_FOR_USERS:
                    names = ", ".join(f'"{c}"' for c in columns)
                    conn.exec_driver_sql(f"ALTER TABLE {table.name} RENAME TO {table.name}_old")
                    table.create(conn)
                    conn.exec_driver_sql(
                        f"INSERT INTO {table.name} (user_id, {names}) SELECT ?, {names} FROM {table.name}_old",
                        (owner,),
                    )
                    conn.exec_driver_sql(f"DROP TABLE {table.name}_old")
                else:
                    conn.exec_driver_sql(
                        f"ALTER TABLE {table.name} ADD COLUMN user_id INTEGER REFERENCES users(id)"
                    )
                    conn.exec_driver_sql(f"UPDATE {table.name} SET user_id = ?", (new_owner,))
                    conn.exec_driver_sql(
                        f"CREATE INDEX IF NOT EXISTS ix_{table.name}_user_id ON {table.name}(user_id)"
                    )
            conn.commit()
        except BaseException:
            conn.rollback()
            raise


def _share_exercises(target_engine: Engine | None = None) -> None:
    """Las bases migradas entre el 2026-12-30 y los ejercicios generales no tienen
    users.is_admin: el primer usuario pasa a ser administrador, y los ejercicios que tenía,
    generales. Una sola vez (después, uno sin promover es suyo); todo o nada."""
    with (target_engine or engine).connect() as conn:
        conn.exec_driver_sql("BEGIN IMMEDIATE")
        try:
            columns = {row[1] for row in conn.exec_driver_sql("PRAGMA table_info(users)")}
            if columns and "is_admin" not in columns:
                conn.exec_driver_sql("ALTER TABLE users ADD COLUMN is_admin INTEGER NOT NULL DEFAULT 0")
                conn.exec_driver_sql("UPDATE users SET is_admin = 1 WHERE id = (SELECT MIN(id) FROM users)")
                conn.exec_driver_sql(
                    "UPDATE exercises SET user_id = NULL WHERE user_id = (SELECT MIN(id) FROM users)"
                )
            conn.commit()
        except BaseException:
            conn.rollback()
            raise


def _owned_tables() -> list[Table]:
    return [m.local_table for m in Base.registry.mappers if issubclass(m.class_, Owned | Shareable)]


def _legacy_user_id(conn: Connection) -> int:
    username = os.environ.get("LAYSTRA_LEGACY_USER", "").lower()
    if not re.match(USERNAME_PATTERN, username):
        # Mejor no arrancar que dejar los datos a nombre de quien no podrá entrar.
        raise RuntimeError(
            "This database predates users: set LAYSTRA_LEGACY_USER to its owner's username "
            "(3-30 characters: a-z, 0-9, . _ -)"
        )
    conn.exec_driver_sql("INSERT OR IGNORE INTO users (username, is_admin) VALUES (?, 1)", (username,))
    return conn.exec_driver_sql("SELECT id FROM users WHERE username = ?", (username,)).scalar_one()


def get_db() -> Generator[Session, None, None]:
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

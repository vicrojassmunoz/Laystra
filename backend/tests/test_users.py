import sqlite3
from datetime import timedelta

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, text

from app import auth, models
from app.db import (
    Base,
    _add_missing_columns,
    _ensure_builtin_habit_index,
    _ensure_workout_client_id_index,
    _give_data_an_owner,
    _backfill_workout_set_equipment,
    _owned_tables,
    _share_exercises,
)
from app.main import app
from app.services import catalog
from tests.conftest import TestingSessionLocal, client_of
from tests.conftest import engine as test_engine

D = "2026-12-28"
PASSWORD = "una contraseña"


@pytest.fixture
def anonymous() -> TestClient:
    return TestClient(app)


def _invite() -> str:
    with TestingSessionLocal() as db:
        return auth.create_invite(db)


def _register(client: TestClient, username: str = "Rafa", code: str | None = None):
    return client.post(
        "/auth/register",
        json={"username": username, "password": PASSWORD, "invite_code": code or _invite()},
    )


def _bearer(response) -> dict[str, str]:
    return {"Authorization": f"Bearer {response.json()['token']}"}


# --- Registro y sesiones ---


def test_new_user_starts_with_the_catalog_and_nothing_else(anonymous):
    response = _register(anonymous)
    assert response.status_code == 201
    assert response.json()["user"]["username"] == "rafa"
    headers = _bearer(response)

    assert anonymous.get("/auth/me", headers=headers).json()["username"] == "rafa"
    assert len(anonymous.get("/exercises", headers=headers).json()) == 24
    for path in ("/routines", "/workouts", "/gyms", "/goals", "/body-metrics", "/injuries"):
        assert anonymous.get(path, headers=headers).json() == [], path
    assert {h["kind"] for h in anonymous.get("/habits", headers=headers).json()} == {"water", "steps"}


def test_invite_is_required_and_works_once(anonymous):
    code = _invite()
    assert _register(anonymous, code="NOEXISTE").status_code == 403
    assert _register(anonymous, code=f" {code.lower()} ").status_code == 201
    assert _register(anonymous, "otro", code).status_code == 403


def test_expired_invite_is_rejected(anonymous):
    code = _invite()
    with TestingSessionLocal() as db:
        db.get(models.Invite, code).created_at -= timedelta(days=auth.INVITE_DAYS)
        db.commit()
    assert _register(anonymous, code=code).status_code == 403


def test_taken_username_does_not_spend_the_invite(anonymous):
    code = _invite()
    assert _register(anonymous, "ANA", code).status_code == 409
    assert _register(anonymous, "rafa", code).status_code == 201


@pytest.mark.parametrize("username,password", [("ab", PASSWORD), ("con espacio", PASSWORD), ("rafa", "corta")])
def test_invalid_credentials_are_rejected(anonymous, username, password):
    body = {"username": username, "password": password, "invite_code": _invite()}
    assert anonymous.post("/auth/register", json=body).status_code == 422


def test_login_and_logout(anonymous):
    first = _bearer(_register(anonymous))
    login = {"username": " RAFA ", "password": PASSWORD}
    second = _bearer(anonymous.post("/auth/login", json=login))
    assert anonymous.post("/auth/login", json={**login, "password": "equivocada"}).status_code == 403
    assert anonymous.post("/auth/login", json={**login, "username": "nadie"}).status_code == 403
    # "ana" existe, pero sin contraseña: como el dueño recién migrado.
    assert anonymous.post("/auth/login", json={**login, "username": "ana"}).status_code == 403

    assert anonymous.post("/auth/logout", headers=second).status_code == 204
    assert anonymous.get("/auth/me", headers=second).status_code == 401
    assert anonymous.get("/auth/me", headers=first).status_code == 200


def test_secrets_are_not_stored_in_clear(anonymous):
    token = _register(anonymous).json()["token"]
    with TestingSessionLocal() as db:
        assert PASSWORD not in db.query(models.User).filter_by(username="rafa").one().password_hash
        assert db.query(models.AuthToken).filter_by(token_hash=token).first() is None


def test_app_without_login_acts_as_the_legacy_user_only_while_enabled(anonymous, monkeypatch):
    response = anonymous.get("/routines")
    assert response.status_code == 401
    assert response.headers["www-authenticate"] == "Bearer"

    monkeypatch.setenv("LAYSTRA_LEGACY_USER", "Ana")
    # Con otro usuario dado de alta no vale, aunque la variable siga puesta.
    assert anonymous.get("/routines").status_code == 401
    with TestingSessionLocal() as db:
        db.query(models.User).filter_by(username="berto").delete()
        db.commit()
    assert len(anonymous.get("/routines").json()) == 2
    # Una sesión caducada nunca acaba en los datos del dueño.
    assert anonymous.get("/routines", headers={"Authorization": "Bearer caducado"}).status_code == 401
    assert anonymous.get("/routines", headers={"Authorization": ""}).status_code == 401


# --- Aislamiento ---


OWN_EXERCISE = {
    "name": "Mi ejercicio",
    "unit": "kg",
    "muscle_group_primary": "Pecho",
    "muscle_group_secondary": ["Hombros"],
}


def _fill(client: TestClient) -> None:
    """Una fila, como mínimo, en cada tabla con dueño."""
    exercise = client.post("/exercises", json=OWN_EXERCISE).json()["id"]
    gym = client.post("/gyms", json={"name": "SFA"}).json()["id"]
    sets = [{"exercise_id": exercise, "weight": 50, "reps": 8, "order": 0}]
    workout = {"date": D, "routine_id": None, "gym_id": gym, "client_id": "mismo-id", "sets": sets}
    habit = {"name": "Creatina", "kind": "check"}
    injury = {"title": "Hombro", "body_area": "hombro", "severity": "leve", "since": D}
    for method, path, body in [
        ("post", "/workouts", workout),
        ("post", "/body-metrics", {"date": D, "weight": 70}),
        ("post", "/goals", {"text": "Dominadas"}),
        ("post", "/water/containers", {"name": "Jarra", "ml": 900}),
        ("post", "/water/entries", {"date": D, "ml": 500}),
        ("post", "/injuries", injury),
        ("put", f"/steps/{D}", {"steps": 9000}),
        ("put", "/schedule/0", {"routine_id": client.get("/routines").json()[0]["id"]}),
    ]:
        response = client.request(method, path, json=body)
        assert response.status_code in (200, 201), (path, response.text)
    habit_id = client.post("/habits", json=habit).json()["id"]
    assert client.put(f"/habits/{habit_id}/log", json={"date": D, "value": 1}).status_code == 200


def _dump(user_id: int) -> dict[str, list]:
    children = {
        "workout_sets": "workout_id IN (SELECT id FROM workouts WHERE user_id = :u)",
        "routine_exercises": "routine_id IN (SELECT id FROM routines WHERE user_id = :u)",
        "exercise_secondary_muscles": "exercise_id IN (SELECT id FROM exercises WHERE user_id = :u)",
        "habit_logs": "habit_id IN (SELECT id FROM habits WHERE user_id = :u)",
    }
    tables = {t.name: "user_id = :u" for t in _owned_tables()} | children
    with test_engine.connect() as conn:
        return {
            name: [tuple(r) for r in conn.execute(text(f"SELECT * FROM {name} WHERE {where}"), {"u": user_id})]
            for name, where in tables.items()
        }


GENERAL = range(1, 25)  # los de seed_example


def test_no_route_reads_or_changes_another_users_data(client):
    _fill(client)
    before = _dump(1)
    assert all(before.values()), [name for name, rows in before.items() if not rows]

    other = client_of(2)
    ids = range(1, 30)
    assert client.get("/exercises").json()[-1]["id"] in set(ids) - set(GENERAL)
    bodies = {
        "/exercises/{exercise_id}": {"name": "X", "unit": "kg", "equipment": "cable", "muscle_group_primary": "Pecho"},
        "/routines/{routine_id}": {"name": "X", "exercises": []},
        "/workouts/{workout_id}": {"date": D, "routine_id": None, "sets": []},
        "/goals/{goal_id}": {"text": "X", "done": True},
        "/gyms/{gym_id}": {"name": "X"},
        "/water/containers/{container_id}": {"name": "X", "ml": 1},
        "/injuries/{injury_id}": {"title": "X", "body_area": "hombro", "severity": "leve", "since": D},
        "/habits/{habit_id}": {"name": "X", "kind": "check"},
        "/habits/{habit_id}/log": {"date": D, "value": 0},
    }
    tried = set()
    for path, operations in app.openapi()["paths"].items():
        if not path.count("{") or path in ("/schedule/{day}", "/steps/{day}"):
            continue
        param = path[path.index("{") : path.index("}") + 1]
        for method in operations:
            tried.add((method, path))
            for row_id in ids:
                # Si faltara el cuerpo daría 422 y no se probaría nada.
                body = bodies[path] if method == "put" else None
                response = other.request(method, path.replace(param, str(row_id)), json=body)
                expected = 404
                if path.startswith("/exercises/") and row_id in GENERAL:
                    expected = 403 if method == "put" else 200
                assert response.status_code == expected, (method, path, row_id, response.text)
    assert ("delete", "/workouts/{workout_id}") in tried
    assert _dump(1) == before


def test_lists_and_totals_are_empty_for_the_other_user(client):
    _fill(client)
    other = client_of(2)
    assert {e["id"] for e in other.get("/exercises").json()} == set(GENERAL)
    for path in ("/routines", "/workouts", "/gyms", "/goals", "/body-metrics", "/injuries"):
        assert client.get(path).json() != [], path
        assert other.get(path).json() == [], path
    assert other.get("/exercises/progress", params={"ids": [25]}).json() == []
    assert all(d["routine_id"] is None for d in other.get("/schedule").json())
    assert other.get("/today", params={"date": D}).json()["routine_id"] is None
    assert other.get("/water", params={"date": D}).json()["total_ml"] == 0
    assert all(d["total_ml"] == 0 for d in other.get("/water/history", params={"end": D}).json())
    assert all(d["steps"] == 0 for d in other.get("/steps", params={"end": D}).json())
    summary = other.get("/analytics/summary", params={"date": D}).json()
    assert summary["week_tonnage"] == 0 and summary["recent_prs"] == []
    assert [h["progress"] for h in other.get("/habits/today", params={"date": D}).json()] == [0, 0]
    for path in ("/workouts/export", "/water/export"):
        assert len(client.get(path).text.splitlines()) > 1
        assert len(other.get(path).text.splitlines()) == 1


def test_another_users_exercises_routines_and_gyms_cannot_be_referenced(client):
    _fill(client)
    before = _dump(1)
    other = client_of(2)
    sets = [{"exercise_id": 25, "weight": 50, "reps": 8, "order": 0}]
    routine = {"name": "X", "exercises": [{"exercise_id": 25, "target_sets": 3, "order": 0}]}
    assert other.post("/workouts", json={"date": D, "routine_id": None, "sets": sets}).status_code == 404
    assert other.post("/routines", json=routine).status_code == 404
    assert other.put("/schedule/0", json={"routine_id": 1}).status_code == 404

    # Los que se guardan sueltos si la rutina no existe, igual. Y el mismo client_id no choca.
    saved = other.post(
        "/workouts",
        json={"date": D, "routine_id": 1, "gym_id": 1, "client_id": "mismo-id", "sets": []},
    ).json()
    assert saved["routine_id"] is None and saved["gym_id"] is None
    assert _dump(1) == before


def test_both_users_can_fill_every_table(client, anonymous):
    _fill(client)
    before = _dump(1)
    rafa = TestClient(app, headers=_bearer(_register(anonymous)))
    assert rafa.post("/routines", json={"name": "Todo", "exercises": []}).status_code == 201
    _fill(rafa)
    rafa.put("/water/settings", json={"goal_ml": 3000})
    assert _dump(1) == before
    assert all(rows for name, rows in _dump(3).items() if name != "routine_exercises")


def test_session_without_a_user_reads_nothing_and_cannot_write():
    db = TestingSessionLocal()
    db.info.clear()
    assert db.query(models.Exercise).count() == 0
    assert db.get(models.Exercise, 1) is None
    db.add(models.Gym(name="X"))
    with pytest.raises(RuntimeError):
        db.flush()
    db.close()


# --- Migración ---

_OLD_TABLES = """
CREATE TABLE routines (id INTEGER PRIMARY KEY, name VARCHAR NOT NULL);
CREATE TABLE exercises (id INTEGER PRIMARY KEY, name VARCHAR NOT NULL, unit VARCHAR NOT NULL);
CREATE TABLE schedule_entries (id INTEGER NOT NULL, day INTEGER NOT NULL, routine_id INTEGER,
    PRIMARY KEY (id), UNIQUE (day), FOREIGN KEY(routine_id) REFERENCES routines (id) ON DELETE SET NULL);
CREATE TABLE workouts (id INTEGER PRIMARY KEY, date DATE NOT NULL, routine_id INTEGER, client_id TEXT);
CREATE UNIQUE INDEX uq_workouts_client_id ON workouts(client_id);
CREATE TABLE water_settings (id INTEGER PRIMARY KEY, goal_ml INTEGER NOT NULL);
CREATE TABLE steps_days (date DATE NOT NULL, steps INTEGER NOT NULL, PRIMARY KEY (date));
CREATE TABLE habits (id INTEGER PRIMARY KEY, name VARCHAR NOT NULL, kind VARCHAR NOT NULL,
    active BOOLEAN NOT NULL, position INTEGER NOT NULL);
CREATE UNIQUE INDEX uq_habits_builtin_kind ON habits (kind) WHERE kind IN ('water', 'steps');
INSERT INTO routines VALUES (3, 'Pull');
INSERT INTO exercises VALUES (5, 'Curl', 'kg');
INSERT INTO schedule_entries VALUES (1, 0, 3), (2, 1, NULL);
INSERT INTO workouts VALUES (7, '2026-12-28', 3, 'abc');
INSERT INTO water_settings VALUES (1, 3100);
INSERT INTO steps_days VALUES ('2026-12-28', 9000);
INSERT INTO habits VALUES (1, 'Agua', 'water', 1, 0);
"""


@pytest.fixture
def old_db(tmp_path):
    path = tmp_path / "old.db"
    conn = sqlite3.connect(path)
    conn.executescript(_OLD_TABLES)
    conn.close()
    return create_engine(f"sqlite:///{path}")


def _migrate(engine) -> None:
    Base.metadata.create_all(bind=engine)
    _add_missing_columns(engine)
    _give_data_an_owner(engine)
    _share_exercises(engine)
    _ensure_builtin_habit_index(engine)
    _ensure_workout_client_id_index(engine)


def test_migration_gives_everything_to_the_owner(old_db, monkeypatch):
    monkeypatch.setenv("LAYSTRA_LEGACY_USER", "victor")
    _migrate(old_db)
    _migrate(old_db)  # idempotente

    with old_db.connect() as conn:
        rows = lambda sql: [tuple(r) for r in conn.execute(text(sql))]  # noqa: E731
        assert rows("SELECT id, username, password_hash, is_admin FROM users") == [(1, "victor", None, 1)]
        assert rows("SELECT id, user_id FROM exercises") == [(5, None)]
        assert rows("SELECT id, user_id, day, routine_id FROM schedule_entries") == [(1, 1, 0, 3), (2, 1, 1, None)]
        assert rows("SELECT id, user_id, client_id FROM workouts") == [(7, 1, "abc")]
        assert rows("SELECT id, user_id, goal_ml FROM water_settings") == [(1, 1, 3100)]
        assert rows("SELECT user_id, date, steps FROM steps_days") == [(1, "2026-12-28", 9000)]
        assert rows("PRAGMA foreign_key_check") == []

        # Lo que antes solo admitía a una persona.
        conn.execute(text("INSERT INTO users (id, username) VALUES (2, 'rafa')"))
        conn.execute(text("INSERT INTO schedule_entries (user_id, day) VALUES (2, 0)"))
        conn.execute(text("INSERT INTO water_settings (user_id, goal_ml) VALUES (2, 2000)"))
        conn.execute(text("INSERT INTO steps_days (user_id, date, steps) VALUES (2, '2026-12-28', 5)"))
        conn.execute(text("INSERT INTO workouts (user_id, date, client_id) VALUES (2, '2026-12-28', 'abc')"))
        conn.execute(text("INSERT INTO habits (user_id, name, kind, active, position) VALUES (2, 'Agua', 'water', 1, 0)"))


@pytest.mark.parametrize("name", ["", "Víctor"])
def test_migration_needs_a_username_that_can_sign_in(old_db, monkeypatch, name):
    monkeypatch.setenv("LAYSTRA_LEGACY_USER", name)
    with pytest.raises(RuntimeError, match="LAYSTRA_LEGACY_USER"):
        _migrate(old_db)
    monkeypatch.setenv("LAYSTRA_LEGACY_USER", "victor")
    _migrate(old_db)


def test_two_first_requests_for_water_settings_at_once(client, monkeypatch):
    from app.routers import water

    with TestingSessionLocal() as db:
        original = db.commit

        def commit_after_the_other_request():
            monkeypatch.setattr(db, "commit", original)
            db.info["raced"] = client.get("/water/settings").json()["goal_ml"]
            original()

        monkeypatch.setattr(db, "commit", commit_after_the_other_request)
        assert water._get_settings(db).goal_ml == db.info["raced"]
    assert len(client.get("/water/containers").json()) == 4


def test_failed_migration_leaves_the_database_as_it_was(old_db, monkeypatch):
    monkeypatch.setenv("LAYSTRA_LEGACY_USER", "victor")
    Base.metadata.create_all(bind=old_db)
    _add_missing_columns(old_db)
    with old_db.connect() as conn:
        # Hace fallar la última tabla que se reconstruye, con las demás ya cambiadas.
        conn.execute(text("CREATE TABLE steps_days_old (x INTEGER)"))
        conn.commit()
        before = conn.execute(text("SELECT name, sql FROM sqlite_master ORDER BY name")).fetchall()

    with pytest.raises(Exception, match="steps_days_old"):
        _give_data_an_owner(old_db)

    with old_db.connect() as conn:
        assert conn.execute(text("SELECT name, sql FROM sqlite_master ORDER BY name")).fetchall() == before
        assert conn.execute(text("SELECT COUNT(*) FROM users")).scalar() == 0


# --- Ejercicios generales ---


def test_general_exercises_are_shared_but_only_the_admin_changes_them(client):
    other = client_of(2)
    body = {"name": "Press de banca", "unit": "lb", "equipment": "barbell", "muscle_group_primary": "Pecho"}
    sets = [{"exercise_id": 1, "weight": 50, "reps": 8, "order": 0}]
    workout = {"date": D, "routine_id": None, "sets": sets}
    others_workout = other.post("/workouts", json=workout).json()
    mine = client.post("/workouts", json=workout).json()

    assert other.get("/exercises").json()[0]["can_edit"] is False
    assert other.put("/exercises/1", json=body).status_code == 403
    assert client.get("/exercises").json()[0]["can_edit"] is True
    assert client.put("/exercises/1", json=body).status_code == 200

    assert other.get("/exercises").json()[0]["name"] == "Press de banca"
    # El equipo se hereda en lo apuntado por quien lo cambia, no en lo de los demás.
    assert client.get(f"/workouts/{mine['id']}").json()["sets"][0]["equipment"] == "barbell"
    assert other.get(f"/workouts/{others_workout['id']}").json() == others_workout
    # Tampoco al reiniciar el servidor.
    _backfill_workout_set_equipment(test_engine)
    assert other.get(f"/workouts/{others_workout['id']}").json() == others_workout
    # Y el progreso de cada uno es el suyo.
    assert len(other.get("/exercises/1/progress").json()["points"]) == 1


def test_general_exercise_cannot_be_changed_even_by_mistake():
    with TestingSessionLocal() as db:
        db.info["is_admin"] = False
        db.get(models.Exercise, 1).name = "X"
        with pytest.raises(RuntimeError):
            db.flush()


def test_promoting_an_exercise_gives_it_to_everyone_with_its_history(client):
    other = client_of(2)
    created = other.post("/exercises", json=OWN_EXERCISE).json()
    assert created["can_edit"] is True
    sets = [{"exercise_id": created["id"], "weight": 50, "reps": 8, "order": 0}]
    other.post("/workouts", json={"date": D, "routine_id": None, "sets": sets})
    names = lambda c: [e["name"] for e in c.get("/exercises").json()]  # noqa: E731
    assert "Mi ejercicio" not in names(client)

    with TestingSessionLocal() as db:
        assert catalog.own_exercises(db) == [(created["id"], "Mi ejercicio", "berto")]
        assert catalog.promote(db, created["id"]) == "Mi ejercicio"
        assert catalog.own_exercises(db) == []
        with pytest.raises(ValueError):
            catalog.promote(db, created["id"])

    assert "Mi ejercicio" in names(client)
    assert len(other.get(f"/exercises/{created['id']}/progress").json()["points"]) == 1
    again = client.post("/exercises", json={**OWN_EXERCISE, "name": "MI EJERCICIO"}).json()
    with TestingSessionLocal() as db, pytest.raises(ValueError, match="ya hay"):
        catalog.promote(db, again["id"])


def test_copy_routines(client):
    def copy():
        with TestingSessionLocal() as db:
            return catalog.copy_routines(db, db.get(models.User, 1), db.get(models.User, 2))

    before = _dump(1)
    assert copy() == ["Push day", "Pierna"]
    assert copy() == []
    assert _dump(1) == before
    plan = lambda c: [  # noqa: E731
        (r["name"], [(e["exercise_id"], e["target_sets"], e["order"]) for e in r["exercises"]])
        for r in c.get("/routines").json()
    ]
    assert plan(client_of(2)) == plan(client)

    own = client.post("/exercises", json=OWN_EXERCISE).json()["id"]
    items = [{"exercise_id": own, "target_sets": 3, "order": 0}]
    client.post("/routines", json={"name": "Con uno propio", "exercises": items})
    with pytest.raises(ValueError, match="no son generales"):
        copy()


def test_database_already_migrated_to_users_shares_the_owners_exercises(old_db, monkeypatch):
    monkeypatch.setenv("LAYSTRA_LEGACY_USER", "victor")
    _migrate(old_db)
    with old_db.connect() as conn:  # como quedó producción el 2026-12-30
        conn.execute(text("UPDATE exercises SET user_id = 1"))
        conn.execute(text("ALTER TABLE users DROP COLUMN is_admin"))
        conn.commit()
    _share_exercises(old_db)
    with old_db.connect() as conn:
        assert conn.execute(text("SELECT id, user_id FROM exercises")).fetchall() == [(5, None)]
        assert conn.execute(text("SELECT id, is_admin FROM users")).fetchall() == [(1, 1)]
        # Uno propio creado después no se comparte al reiniciar.
        conn.execute(text("INSERT INTO exercises (id, name, unit, user_id) VALUES (6, 'Mío', 'kg', 1)"))
        conn.commit()
    _share_exercises(old_db)
    with old_db.connect() as conn:
        assert conn.execute(text("SELECT user_id FROM exercises WHERE id = 6")).scalar() == 1


# --- Ids que pone la app ---

CLIENT_ID = 1_798_700_000_000_123


def test_creating_with_an_id_twice_updates_instead_of_duplicating(client):
    exercise = {**OWN_EXERCISE, "id": CLIENT_ID}
    assert client.post("/exercises", json=exercise).json()["id"] == CLIENT_ID
    assert client.post("/exercises", json={**exercise, "name": "Otro"}).json()["name"] == "Otro"
    assert len(client.get("/exercises").json()) == 25

    items = [{"exercise_id": CLIENT_ID, "target_sets": 3, "order": 0}]
    routine = {"id": CLIENT_ID, "name": "Mía", "figure": "nike", "exercises": items}
    assert client.post("/routines", json=routine).json()["id"] == CLIENT_ID
    again = client.post("/routines", json={**routine, "name": "Suya"}).json()
    assert (again["name"], again["figure"], len(again["exercises"])) == ("Suya", "nike", 1)
    assert len(client.get("/routines").json()) == 3


def test_a_client_id_taken_by_someone_else_is_a_409(client):
    routine = {"id": CLIENT_ID, "name": "Mía", "exercises": []}
    client.post("/exercises", json={**OWN_EXERCISE, "id": CLIENT_ID})
    client.post("/routines", json=routine)
    before = _dump(1)
    other = client_of(2)
    assert other.post("/exercises", json={**OWN_EXERCISE, "id": CLIENT_ID, "name": "X"}).status_code == 409
    assert other.post("/routines", json={**routine, "name": "X"}).status_code == 409
    assert _dump(1) == before


@pytest.mark.parametrize("bad", [1, 2**53])
def test_client_ids_out_of_range_are_rejected(client, bad):
    assert client.post("/exercises", json={**OWN_EXERCISE, "id": bad}).status_code == 422


def test_retrying_a_creation_after_it_was_promoted_changes_nothing(client):
    other = client_of(2)
    exercise = {**OWN_EXERCISE, "id": CLIENT_ID}
    other.post("/exercises", json=exercise)
    with TestingSessionLocal() as db:
        catalog.promote(db, CLIENT_ID)
    assert other.post("/exercises", json={**exercise, "name": "X"}).json()["name"] == "Mi ejercicio"

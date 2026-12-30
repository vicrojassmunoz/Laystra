"""Tareas del dueño sobre lo de todos (app/manage.py). Ven los datos de cualquier usuario:
no usar desde un endpoint."""

from sqlalchemy import select, update
from sqlalchemy.orm import Session

from app import models
from app.tenancy import act_as

# Core y no ORM: UserSession no filtra estas consultas.
_exercises = models.Exercise.__table__


def own_exercises(db: Session) -> list[tuple[int, str, str]]:
    """Los que solo tiene quien los creó: (id, nombre, usuario)."""
    users = models.User.__table__
    query = (
        select(_exercises.c.id, _exercises.c.name, users.c.username)
        .join(users, users.c.id == _exercises.c.user_id)
        .order_by(_exercises.c.name)
    )
    return [tuple(row) for row in db.execute(query)]


def promote(db: Session, exercise_id: int) -> str:
    """Lo hace general conservando su id: lo ya entrenado con él no cambia."""
    row = db.execute(select(_exercises).where(_exercises.c.id == exercise_id)).first()
    if row is None or row.user_id is None:
        raise ValueError(f"{exercise_id} no es un ejercicio propio de nadie")
    general = db.execute(select(_exercises.c.name).where(_exercises.c.user_id.is_(None))).scalars()
    if row.name.casefold() in {name.casefold() for name in general}:
        raise ValueError(f"ya hay un ejercicio general llamado {row.name}")
    db.execute(update(_exercises).where(_exercises.c.id == exercise_id).values(user_id=None))
    db.commit()
    return row.name


def copy_routines(db: Session, source: models.User, target: models.User) -> list[str]:
    """Copia las rutinas (no la semana). Las que ya tenga con ese nombre se saltan."""
    act_as(db, source.id)
    routines = db.query(models.Routine).order_by(models.Routine.id).all()
    general = {id_ for (id_,) in db.query(models.Exercise.id).filter(models.Exercise.user_id.is_(None))}
    copies = []
    for routine in routines:
        if any(item.exercise_id not in general for item in routine.exercises):
            raise ValueError(f"{routine.name} usa ejercicios que no son generales")
        items = [
            models.RoutineExercise(
                exercise_id=item.exercise_id,
                target_sets=item.target_sets,
                order=item.order,
                superset_group=item.superset_group,
            )
            for item in routine.exercises
        ]
        copies.append(models.Routine(name=routine.name, figure=routine.figure, exercises=items))
    act_as(db, target.id)
    existing = {name for (name,) in db.query(models.Routine.name)}
    copies = [routine for routine in copies if routine.name not in existing]
    db.add_all(copies)
    db.commit()
    return [routine.name for routine in copies]

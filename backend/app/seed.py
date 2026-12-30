from sqlalchemy.orm import Session

from app import models
from app.muscle_taxonomy import EXERCISE_MUSCLE_GROUPS


_CATALOG = [
    "Press banca",
    "Sentadilla",
    "Peso muerto",
    "Dominadas",
    "Remo con barra",
    "Remo mancuerna unilateral",
    "Flexiones",
    "Pullover",
    "Curl martillo",
    "Remo con goma cerrado unilateral",
    "Facepull",
    "Fondos",
    "Press inclinado unilateral",
    "Elevaciones laterales",
    "Curl con goma",
    "Flexiones declinadas con goma",
    "Triceps sobre cabeza",
    "Sentadilla búlgara",
    "Curl femoral goma",
    "Goblet squat",
    "Peso muerto rumano",
    "Gemelo de pie",
    "Plancha (abdomen)",
    "Swings con kettlebell",
]
_BODYWEIGHT = {"Dominadas", "Flexiones", "Fondos", "Plancha (abdomen)"}


def _exercise(name: str, unit: str = "kg") -> models.Exercise:
    """Construye un Exercise ya clasificado por grupo muscular a partir del
    catálogo compartido en app/muscle_taxonomy.py — una DB nueva (tests, dev
    limpio) nace clasificada sin depender del backfill ad-hoc de app/db.py,
    que existe solo para laystra.db en producción (tenía estas filas ya
    insertadas antes de que este campo existiera)."""
    primary, secondaries = EXERCISE_MUSCLE_GROUPS[name]
    return models.Exercise(
        name=name,
        unit=unit,
        muscle_group_primary=primary,
        secondary_muscles=[models.ExerciseSecondaryMuscle(muscle_group=m) for m in secondaries],
    )


def seed_catalog(db: Session) -> dict[str, models.Exercise]:
    """Los ejercicios generales de una base nueva. No confirma la transacción."""
    exercises = {
        name: _exercise(name, unit="bw" if name in _BODYWEIGHT else "kg") for name in _CATALOG
    }
    for exercise in exercises.values():
        db.add(exercise)
    db.flush()
    # Nacen con el dueño de la sesión, como cualquier fila; sin él son de todos.
    ids = [exercise.id for exercise in exercises.values()]
    db.query(models.Exercise).filter(models.Exercise.id.in_(ids)).update({"user_id": None})
    return exercises


def seed_example(db: Session) -> None:
    """Catálogo, dos rutinas y su semana: los datos de los tests."""
    exercises = seed_catalog(db)
    bench, row = exercises["Press banca"], exercises["Remo con barra"]
    squat, deadlift = exercises["Sentadilla"], exercises["Peso muerto"]
    pullup = exercises["Dominadas"]

    push = models.Routine(
        name="Push day",
        exercises=[
            models.RoutineExercise(exercise_id=bench.id, target_sets=4, order=0),
            models.RoutineExercise(exercise_id=row.id, target_sets=3, order=1),
        ],
    )
    leg = models.Routine(
        name="Pierna",
        exercises=[
            models.RoutineExercise(exercise_id=squat.id, target_sets=4, order=0),
            models.RoutineExercise(exercise_id=deadlift.id, target_sets=3, order=1),
            models.RoutineExercise(exercise_id=pullup.id, target_sets=3, order=2),
        ],
    )
    db.add_all([push, leg])
    db.flush()

    for day in range(7):
        routine_id = push.id if day == 0 else leg.id if day == 2 else None
        db.add(models.ScheduleEntry(day=day, routine_id=routine_id))

    db.commit()

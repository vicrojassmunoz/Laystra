import csv
import io

from fastapi import APIRouter, Depends, HTTPException, Response
from sqlalchemy.orm import Session, selectinload

from app import models
from app.db import get_db
from app.schemas.workout import Workout, WorkoutCreate, WorkoutSetCreate
from app.services.csv_safe import csv_safe
from app.services.superset import validate_superset_groups

router = APIRouter(prefix="/workouts", tags=["workouts"])

_EXPORT_HEADER = ["date", "exercise", "weight", "reps", "set_order", "unit", "superset_group", "notes", "rest_seconds", "warmup", "drop", "effort", "target_reps", "suggested_weight", "gym", "equipment", "bw_extra"]
_EXPORT_FILENAME = "laystra-workouts.csv"


def _sets_from_payload(items: list[WorkoutSetCreate], db: Session) -> list[models.WorkoutSet]:
    sets: list[models.WorkoutSet] = []
    for item in items:
        exercise = db.get(models.Exercise, item.exercise_id)
        if exercise is None:
            raise HTTPException(status_code=404, detail=f"Exercise {item.exercise_id} not found")
        data = item.model_dump()
        unit = data["unit"] = item.unit or exercise.unit
        if unit == "bw":
            data["equipment"] = None
        else:
            data["bw_extra"] = None
            data["equipment"] = item.equipment or exercise.equipment
        sets.append(models.WorkoutSet(**data))
    return sets


@router.get("", response_model=list[Workout])
def list_workouts(db: Session = Depends(get_db)) -> list[models.Workout]:
    return (
        db.query(models.Workout)
        .options(selectinload(models.Workout.sets))
        .order_by(models.Workout.date.desc(), models.Workout.id.desc())
        .all()
    )


@router.post("", response_model=Workout, status_code=201)
def create_workout(payload: WorkoutCreate, db: Session = Depends(get_db)) -> models.Workout:
    # Rutina borrada a mitad de sesión o antes de subir la cola: el entreno se
    # guarda suelto (como quedan los históricos al borrarla) en vez de perderse.
    routine_id = payload.routine_id
    if routine_id is not None and db.get(models.Routine, routine_id) is None:
        routine_id = None
    # Lo mismo con un espacio borrado.
    gym_id = payload.gym_id
    if gym_id is not None and db.get(models.Gym, gym_id) is None:
        gym_id = None
    validate_superset_groups(payload.sets)

    # Reintento de un guardado cuya respuesta se perdió: se actualiza el mismo
    # entreno (el usuario pudo corregir algo entre medias) en vez de duplicarlo.
    workout = None
    if payload.client_id is not None:
        workout = db.query(models.Workout).filter_by(client_id=payload.client_id).first()
    if workout is None:
        workout = models.Workout(client_id=payload.client_id)
        db.add(workout)

    workout.date = payload.date
    workout.routine_id = routine_id
    if "gym_id" in payload.model_fields_set:
        workout.gym_id = gym_id
    workout.notes = payload.notes
    workout.duration_seconds = payload.duration_seconds
    workout.sets = _sets_from_payload(payload.sets, db)
    db.commit()
    db.refresh(workout)
    return workout


@router.get("/export")
def export_workouts(db: Session = Depends(get_db)) -> Response:
    """CSV plano (una fila por WorkoutSet) para backup/Excel. Declarado antes
    de GET /{workout_id} para que FastAPI no interprete "export" como id."""
    exercises_by_id: dict[int, models.Exercise] = {e.id: e for e in db.query(models.Exercise).all()}
    gym_names = {g.id: g.name for g in db.query(models.Gym).all()}
    workouts = (
        db.query(models.Workout)
        .options(selectinload(models.Workout.sets))
        .order_by(models.Workout.date.desc(), models.Workout.id.desc())
        .all()
    )

    buffer = io.StringIO()
    writer = csv.writer(buffer, quoting=csv.QUOTE_MINIMAL)
    writer.writerow(_EXPORT_HEADER)
    for workout in workouts:
        for workout_set in workout.sets:
            exercise = exercises_by_id.get(workout_set.exercise_id)
            name = exercise.name if exercise is not None else f"Ejercicio #{workout_set.exercise_id}"
            unit = workout_set.unit or (exercise.unit if exercise is not None else "kg")
            superset = "" if workout_set.superset_group is None else str(workout_set.superset_group)
            writer.writerow(
                [
                    workout.date.isoformat(),
                    csv_safe(name),
                    workout_set.weight,
                    workout_set.reps,
                    workout_set.order,
                    unit,
                    superset,
                    csv_safe(workout.notes or ""),
                    "" if workout_set.rest_seconds is None else workout_set.rest_seconds,
                    "1" if workout_set.is_warmup else "",
                    "1" if workout_set.is_drop else "",
                    "" if workout_set.effort is None else workout_set.effort,
                    "" if workout_set.target_reps is None else workout_set.target_reps,
                    "" if workout_set.suggested_weight is None else workout_set.suggested_weight,
                    csv_safe(gym_names.get(workout.gym_id, "")),
                    workout_set.equipment or "",
                    "" if workout_set.bw_extra is None else workout_set.bw_extra,
                ]
            )

    body = "\ufeff" + buffer.getvalue()
    return Response(
        content=body.encode("utf-8"),
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="{_EXPORT_FILENAME}"'},
    )


@router.get("/{workout_id}", response_model=Workout)
def get_workout(workout_id: int, db: Session = Depends(get_db)) -> models.Workout:
    workout = db.get(models.Workout, workout_id)
    if workout is None:
        raise HTTPException(status_code=404, detail="Workout not found")
    return workout


@router.put("/{workout_id}", response_model=Workout)
def update_workout(
    workout_id: int, payload: WorkoutCreate, db: Session = Depends(get_db)
) -> models.Workout:
    workout = db.get(models.Workout, workout_id)
    if workout is None:
        raise HTTPException(status_code=404, detail="Workout not found")

    if payload.routine_id is not None and db.get(models.Routine, payload.routine_id) is None:
        raise HTTPException(status_code=404, detail="Routine not found")
    if payload.gym_id is not None and db.get(models.Gym, payload.gym_id) is None:
        raise HTTPException(status_code=404, detail="Gym not found")
    validate_superset_groups(payload.sets)

    workout.date = payload.date
    workout.routine_id = payload.routine_id
    # Una app anterior no lo envía: se conserva.
    if "gym_id" in payload.model_fields_set:
        workout.gym_id = payload.gym_id
    workout.notes = payload.notes
    workout.duration_seconds = payload.duration_seconds
    workout.sets = _sets_from_payload(payload.sets, db)
    db.commit()
    db.refresh(workout)
    return workout


@router.delete("/{workout_id}", status_code=204)
def delete_workout(workout_id: int, db: Session = Depends(get_db)) -> None:
    workout = db.get(models.Workout, workout_id)
    if workout is None:
        raise HTTPException(status_code=404, detail="Workout not found")

    # Workout.sets uses cascade="all, delete-orphan" (see app/models.py), so
    # deleting the workout also deletes its WorkoutSet rows.
    db.delete(workout)
    db.commit()

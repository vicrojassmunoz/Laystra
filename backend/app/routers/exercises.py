from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session, selectinload

from app import models
from app.db import get_db
from app.schemas.exercise import Exercise, ExerciseCreate
from app.schemas.progress import ProgressPoint, ProgressResponse
from app.units import mark_kg, set_kind, to_kg

router = APIRouter(prefix="/exercises", tags=["exercises"])


@router.get("", response_model=list[Exercise])
def list_exercises(db: Session = Depends(get_db)) -> list[models.Exercise]:
    return db.query(models.Exercise).order_by(models.Exercise.id).all()


@router.post("", response_model=Exercise, status_code=201)
def create_exercise(payload: ExerciseCreate, db: Session = Depends(get_db)) -> models.Exercise:
    # No se puede pasar **payload.model_dump() directo al constructor: muscle_group_secondary
    # no es una columna real en models.Exercise, es la property de solo lectura respaldada por
    # la relación secondary_muscles — hay que construir sus filas hijas explícitamente.
    exercise = models.Exercise(
        name=payload.name,
        unit=payload.unit,
        equipment=payload.equipment,
        muscle_group_primary=payload.muscle_group_primary,
        secondary_muscles=[
            models.ExerciseSecondaryMuscle(muscle_group=m) for m in payload.muscle_group_secondary
        ],
    )
    db.add(exercise)
    db.commit()
    db.refresh(exercise)
    return exercise


@router.put("/{exercise_id}", response_model=Exercise)
def update_exercise(
    exercise_id: int,
    payload: ExerciseCreate,
    db: Session = Depends(get_db),
) -> models.Exercise:
    exercise = db.get(models.Exercise, exercise_id)
    if exercise is None:
        raise HTTPException(status_code=404, detail="Exercise not found")

    exercise.name = payload.name
    exercise.unit = payload.unit
    # Una app anterior no lo envía: se conserva.
    if "equipment" in payload.model_fields_set:
        exercise.equipment = payload.equipment
        if payload.equipment is not None:
            # Lo apuntado sin equipo lo hereda; lo hecho con otro no se toca.
            db.query(models.WorkoutSet).filter(
                models.WorkoutSet.exercise_id == exercise_id,
                models.WorkoutSet.equipment.is_(None),
                models.WorkoutSet.unit != "bw",
            ).update({"equipment": payload.equipment})
    exercise.muscle_group_primary = payload.muscle_group_primary
    exercise.secondary_muscles = [
        models.ExerciseSecondaryMuscle(muscle_group=muscle_group)
        for muscle_group in payload.muscle_group_secondary
    ]

    db.commit()
    db.refresh(exercise)
    return exercise


def _workouts_with(exercise_ids: list[int], db: Session) -> list[models.Workout]:
    return (
        db.query(models.Workout)
        .filter(models.Workout.sets.any(models.WorkoutSet.exercise_id.in_(exercise_ids)))
        .options(selectinload(models.Workout.sets))
        .order_by(models.Workout.date, models.Workout.id)
        .all()
    )


def _progress(exercise: models.Exercise, workouts: list[models.Workout]) -> ProgressResponse:
    exercise_id = exercise.id
    points: list[ProgressPoint] = []
    for workout in workouts:
        by_kind: dict[str, list[models.WorkoutSet]] = {}
        for s in workout.sets:
            if s.exercise_id == exercise_id and not s.is_warmup:
                by_kind.setdefault(set_kind(s.unit or exercise.unit, s.equipment), []).append(s)
        for matching_sets in by_kind.values():
            # Las bajadas suman reps, pero la marca del día es de una serie principal.
            main_sets = [s for s in matching_sets if not s.is_drop] or matching_sets
            best = max(
                main_sets, key=lambda s: mark_kg(s.weight, s.unit or exercise.unit, s.bw_extra)
            )
            points.append(
                ProgressPoint(
                    date=workout.date,
                    workout_id=workout.id,
                    best_weight=best.weight,
                    total_reps=sum(s.reps for s in matching_sets),
                    unit=best.unit or exercise.unit,
                    equipment=best.equipment,
                    bw_extra=best.bw_extra,
                    best_set_volume_kg=max(
                        to_kg(s.weight, s.unit or exercise.unit) * s.reps for s in main_sets
                    ),
                )
            )

    return ProgressResponse(
        exercise_id=exercise.id,
        exercise_name=exercise.name,
        equipment=exercise.equipment,
        points=points,
    )


@router.get("/progress", response_model=list[ProgressResponse])
def get_progress_batch(
    ids: list[int] = Query(max_length=100), db: Session = Depends(get_db)
) -> list[ProgressResponse]:
    """Progreso de varios ejercicios en una sola petición (los ids desconocidos se omiten)."""
    exercises = db.query(models.Exercise).filter(models.Exercise.id.in_(ids)).all()
    workouts = _workouts_with(ids, db)
    return [_progress(exercise, workouts) for exercise in exercises]


@router.get("/{exercise_id}/progress", response_model=ProgressResponse)
def get_exercise_progress(exercise_id: int, db: Session = Depends(get_db)) -> ProgressResponse:
    exercise = db.get(models.Exercise, exercise_id)
    if exercise is None:
        raise HTTPException(status_code=404, detail="Exercise not found")

    return _progress(exercise, _workouts_with([exercise_id], db))

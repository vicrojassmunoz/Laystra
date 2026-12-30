from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app import models
from app.db import get_db
from app.schemas.routine import Routine, RoutineCreate, RoutineNew
from app.services.superset import validate_superset_groups

router = APIRouter(prefix="/routines", tags=["routines"])


@router.get("", response_model=list[Routine])
def list_routines(db: Session = Depends(get_db)) -> list[models.Routine]:
    return db.query(models.Routine).order_by(models.Routine.id).all()


@router.post("", response_model=Routine, status_code=201)
def create_routine(payload: RoutineNew, db: Session = Depends(get_db)) -> models.Routine:
    """Con `id`, repetirlo actualiza la misma en vez de duplicarla."""
    routine = db.get(models.Routine, payload.id) if payload.id is not None else None
    if routine is None:
        routine = models.Routine(id=payload.id)
    _write(routine, payload, db)
    return routine


def _write(routine: models.Routine, payload: RoutineCreate, db: Session) -> None:
    for item in payload.exercises:
        if db.get(models.Exercise, item.exercise_id) is None:
            raise HTTPException(status_code=404, detail=f"Exercise {item.exercise_id} not found")
    validate_superset_groups(payload.exercises)

    routine.name = payload.name
    # Una app anterior no la envía: se conserva.
    if "figure" in payload.model_fields_set:
        routine.figure = payload.figure
    routine.exercises = [models.RoutineExercise(**item.model_dump()) for item in payload.exercises]
    db.add(routine)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail="Routine id already taken") from None
    db.refresh(routine)


@router.get("/{routine_id}", response_model=Routine)
def get_routine(routine_id: int, db: Session = Depends(get_db)) -> models.Routine:
    routine = db.get(models.Routine, routine_id)
    if routine is None:
        raise HTTPException(status_code=404, detail="Routine not found")
    return routine


@router.put("/{routine_id}", response_model=Routine)
def update_routine(
    routine_id: int, payload: RoutineCreate, db: Session = Depends(get_db)
) -> models.Routine:
    routine = db.get(models.Routine, routine_id)
    if routine is None:
        raise HTTPException(status_code=404, detail="Routine not found")

    _write(routine, payload, db)
    return routine


@router.delete("/{routine_id}", status_code=204)
def delete_routine(routine_id: int, db: Session = Depends(get_db)) -> None:
    routine = db.get(models.Routine, routine_id)
    if routine is None:
        raise HTTPException(status_code=404, detail="Routine not found")

    # ScheduleEntry.routine_id and Workout.routine_id use ondelete="SET NULL" at the
    # DB level (see app/models.py) — deleting the routine here lets SQLite null out
    # those references instead of blocking the delete. Requires PRAGMA foreign_keys=ON
    # per connection (already set in app/db.py's connect listener).
    db.delete(routine)
    db.commit()

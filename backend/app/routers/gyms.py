from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app import models
from app.db import get_db
from app.schemas.gym import Gym, GymCreate

router = APIRouter(prefix="/gyms", tags=["gyms"])


def _reject_duplicate(name: str, db: Session, own_id: int | None = None) -> None:
    # En Python y no con lower() de SQLite, que no conoce los acentos.
    for gym in db.query(models.Gym).all():
        if gym.id != own_id and gym.name.casefold() == name.casefold():
            raise HTTPException(status_code=409, detail="Gym already exists")


@router.get("", response_model=list[Gym])
def list_gyms(db: Session = Depends(get_db)) -> list[models.Gym]:
    return db.query(models.Gym).order_by(models.Gym.id).all()


@router.post("", response_model=Gym, status_code=201)
def create_gym(payload: GymCreate, db: Session = Depends(get_db)) -> models.Gym:
    _reject_duplicate(payload.name, db)
    gym = models.Gym(name=payload.name)
    db.add(gym)
    db.commit()
    db.refresh(gym)
    return gym


@router.put("/{gym_id}", response_model=Gym)
def rename_gym(gym_id: int, payload: GymCreate, db: Session = Depends(get_db)) -> models.Gym:
    gym = db.get(models.Gym, gym_id)
    if gym is None:
        raise HTTPException(status_code=404, detail="Gym not found")
    _reject_duplicate(payload.name, db, gym_id)
    gym.name = payload.name
    db.commit()
    db.refresh(gym)
    return gym


@router.delete("/{gym_id}", status_code=204)
def delete_gym(gym_id: int, db: Session = Depends(get_db)) -> None:
    """Los entrenos hechos ahí se quedan, sin espacio (ON DELETE SET NULL)."""
    gym = db.get(models.Gym, gym_id)
    if gym is None:
        raise HTTPException(status_code=404, detail="Gym not found")
    db.delete(gym)
    db.commit()

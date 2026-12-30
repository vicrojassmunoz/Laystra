from datetime import date as date_

from pydantic import BaseModel

from app.schemas.exercise import Equipment


class ProgressPoint(BaseModel):
    date: date_
    workout_id: int
    best_weight: float
    total_reps: int
    unit: str
    # Con qué se hizo ese día y, en peso corporal, el lastre o la ayuda de la mejor serie.
    # Un entreno con el mismo ejercicio de dos maneras da dos puntos.
    equipment: Equipment | None = None
    bw_extra: float | None = None
    # Mejor serie del día por volumen (peso×reps), normalizado a kg para poder
    # comparar entre sesiones aunque la unidad cambie. "bw" cuenta como kg.
    best_set_volume_kg: float = 0.0


class ProgressResponse(BaseModel):
    exercise_id: int
    exercise_name: str
    equipment: Equipment | None = None
    points: list[ProgressPoint]

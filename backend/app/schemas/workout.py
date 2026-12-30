from datetime import date as date_

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.schemas.exercise import Equipment
from app.units import WeightUnit


class WorkoutSetBase(BaseModel):
    exercise_id: int
    weight: float = Field(ge=0)
    reps: int = Field(ge=0)
    order: int = Field(ge=0)
    # None al crear = usar Exercise.unit (default del catálogo). En respuesta
    # es la instantánea del día, no se reescribe si luego cambia el ejercicio.
    unit: WeightUnit | None = None
    # Nulo = set suelto. Mismo entero = mismo bloque de super-serie dentro de
    # este workout (solo comparable dentro del mismo workout). Validado en el
    # router: un valor usado por menos de 2 exercise_id distintos es un 400.
    superset_group: int | None = None
    # Descanso antes de la serie, en segundos; None = sin dato.
    rest_seconds: int | None = None
    # Calentamiento: no cuenta para volumen, récords ni progreso.
    is_warmup: bool = False
    # Bajada de un dropset: va justo detrás de su serie. Suma volumen, pero no
    # cuenta como serie ni para récords.
    is_drop: bool = False
    # Cuánto costó, de 1 (muy fácil) a 5 (al límite); None = sin anotar.
    effort: int | None = None
    # Reps que se buscaban y peso sugerido por la app, en `unit`; None = no había.
    target_reps: int | None = None
    suggested_weight: float | None = None
    # Con qué se hizo. Sin enviarlo (una app anterior), el del ejercicio.
    equipment: Equipment | None = None
    # En peso corporal, kg de lastre (positivo) o de ayuda (negativo), ya sumados en weight.
    bw_extra: float | None = None


class WorkoutSetCreate(WorkoutSetBase):
    # Límites solo de entrada: en la respuesta romperían filas antiguas.
    weight: float = Field(ge=0, le=10_000, allow_inf_nan=False)
    reps: int = Field(ge=0, le=10_000)
    order: int = Field(ge=0, le=10_000)
    rest_seconds: int | None = Field(default=None, ge=0, le=86_400)
    effort: int | None = Field(default=None, ge=1, le=5)
    target_reps: int | None = Field(default=None, ge=1, le=10_000)
    suggested_weight: float | None = Field(default=None, ge=0, le=10_000, allow_inf_nan=False)
    bw_extra: float | None = Field(default=None, ge=-1_000, le=1_000, allow_inf_nan=False)


class WorkoutSet(WorkoutSetBase):
    model_config = ConfigDict(from_attributes=True)

    id: int
    workout_id: int


class WorkoutBase(BaseModel):
    date: date_
    routine_id: int | None = None
    # Espacio donde se hizo; None = sin indicar.
    gym_id: int | None = None
    # Sensaciones del entreno, texto libre. Vacío/solo espacios se guarda como None.
    notes: str | None = Field(default=None, max_length=2000)
    # Duración de la sesión en segundos; None = no medida.
    duration_seconds: int | None = Field(default=None, ge=0)

    @field_validator("notes")
    @classmethod
    def _blank_notes_to_none(cls, value: str | None) -> str | None:
        if value is None:
            return None
        stripped = value.strip()
        return stripped or None


class WorkoutCreate(WorkoutBase):
    client_id: str | None = Field(default=None, min_length=8, max_length=64)
    sets: list[WorkoutSetCreate] = Field(default=[], max_length=500)
    duration_seconds: int | None = Field(default=None, ge=0, le=10**9)


class Workout(WorkoutBase):
    model_config = ConfigDict(from_attributes=True)

    id: int
    sets: list[WorkoutSet] = []

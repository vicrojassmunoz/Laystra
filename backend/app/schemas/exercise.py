from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.schemas.client_id import ClientId
from app.units import WeightUnit

MuscleGroup = Literal[
    "Pecho",
    "Espalda",
    "Hombros",
    "Bíceps",
    "Tríceps",
    "Piernas",
    "Core",
    "Cardio / Otros",
]


# dumbbells: dos mancuernas, y el peso de cada serie es la suma. Copiado a mano en
# mobile/src/utils/equipment.ts.
Equipment = Literal["machine", "cable", "barbell", "dumbbells", "dumbbell", "other"]


class ExerciseBase(BaseModel):
    name: str = Field(min_length=1)
    unit: WeightUnit = "kg"
    muscle_group_secondary: list[MuscleGroup] = []
    equipment: Equipment | None = None

    @field_validator("name")
    @classmethod
    def name_not_blank(cls, value: str) -> str:
        stripped = value.strip()
        if not stripped:
            raise ValueError("name must not be blank")
        return stripped


class ExerciseCreate(ExerciseBase):
    name: str = Field(min_length=1, max_length=100)
    # Obligatorio al crear: no se puede dar de alta un ejercicio sin clasificar.
    muscle_group_primary: MuscleGroup


class ExerciseNew(ExerciseCreate):
    id: ClientId | None = None


class Exercise(ExerciseBase):
    model_config = ConfigDict(from_attributes=True)

    id: int
    # Nullable en la respuesta (a diferencia de ExerciseCreate): un ejercicio
    # "viejo" backfilleado por nombre (ver _backfill_muscle_groups en app/db.py)
    # puede quedarse permanentemente sin clasificar si su nombre no está en
    # EXERCISE_MUSCLE_GROUPS. Si este campo fuera obligatorio aquí, esa única
    # fila haría fallar la serialización de list[Exercise] entero (500 en
    # GET /exercises) en vez de devolver null solo para esa fila.
    muscle_group_primary: MuscleGroup | None
    # Uno general solo lo cambia un administrador.
    can_edit: bool

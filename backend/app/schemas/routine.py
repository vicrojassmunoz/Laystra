from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.schemas.client_id import ClientId


# Mismas claves que Figure en mobile/src/utils/figure.ts.
Figure = Literal[
    "heracles", "atenea", "castor", "corredor", "aquiles", "ayax", "hermes", "nike"
]


class RoutineExerciseBase(BaseModel):
    exercise_id: int
    target_sets: int = Field(gt=0)
    order: int = Field(ge=0)
    # Nulo = ejercicio suelto. Mismo entero = mismo bloque de super-serie dentro
    # de esta rutina (solo comparable dentro de la misma rutina). Validado en el
    # router: un valor usado por menos de 2 exercise_id distintos es un 400.
    superset_group: int | None = None


class RoutineExerciseCreate(RoutineExerciseBase):
    target_sets: int = Field(gt=0, le=100)
    order: int = Field(ge=0, le=1_000)


class RoutineExercise(RoutineExerciseBase):
    model_config = ConfigDict(from_attributes=True)

    id: int
    routine_id: int


class RoutineBase(BaseModel):
    name: str


class RoutineCreate(RoutineBase):
    name: str = Field(min_length=1, max_length=100)
    # Nulo = automática. En un PUT, omitirla conserva la que hubiera (una app sin
    # actualizar no la borra).
    figure: Figure | None = None
    exercises: list[RoutineExerciseCreate] = Field(default=[], max_length=100)

    @field_validator("name")
    @classmethod
    def name_not_blank(cls, value: str) -> str:
        stripped = value.strip()
        if not stripped:
            raise ValueError("name must not be blank")
        return stripped


class RoutineNew(RoutineCreate):
    id: ClientId | None = None


class Routine(RoutineBase):
    model_config = ConfigDict(from_attributes=True)

    id: int
    figure: str | None = None
    exercises: list[RoutineExercise] = []

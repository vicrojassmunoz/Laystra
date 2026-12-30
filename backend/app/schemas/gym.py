from pydantic import BaseModel, ConfigDict, Field, field_validator


class GymCreate(BaseModel):
    name: str = Field(min_length=1, max_length=60)

    @field_validator("name")
    @classmethod
    def name_not_blank(cls, value: str) -> str:
        stripped = value.strip()
        if not stripped:
            raise ValueError("name must not be blank")
        return stripped


class Gym(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str

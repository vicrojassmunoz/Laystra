from datetime import date as date_

from pydantic import BaseModel, ConfigDict, Field


class BodyMetricBase(BaseModel):
    date: date_
    weight: float = Field(gt=0)
    body_fat_pct: float | None = Field(default=None, ge=0, le=100)


class BodyMetricCreate(BodyMetricBase):
    weight: float = Field(gt=0, le=1_000, allow_inf_nan=False)
    body_fat_pct: float | None = Field(default=None, ge=0, le=100, allow_inf_nan=False)


class BodyMetric(BodyMetricBase):
    model_config = ConfigDict(from_attributes=True)

    id: int

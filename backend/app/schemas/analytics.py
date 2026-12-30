from datetime import date

from pydantic import BaseModel

from app.schemas.exercise import Equipment


class MuscleGroupVolume(BaseModel):
    muscle_group: str
    tonnage: float


class MuscleGroupGap(BaseModel):
    muscle_group: str
    days_since_trained: int | None


class WeekVolume(BaseModel):
    start: date
    end: date
    tonnage: float
    workouts: int


class RecentPr(BaseModel):
    exercise_id: int
    exercise_name: str
    equipment: Equipment | None = None
    date: date
    weight: float
    unit: str
    bw_extra: float | None = None
    reps: int
    is_weight_pr: bool
    is_volume_pr: bool


class AnalyticsSummary(BaseModel):
    week_tonnage: float
    volume_by_muscle: list[MuscleGroupVolume]
    days_since_trained: list[MuscleGroupGap]
    weekly_tonnage: list[WeekVolume]
    recent_prs: list[RecentPr]

from datetime import date, timedelta

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session, selectinload

from app import models
from app.db import get_db
from app.muscle_taxonomy import MUSCLE_GROUPS
from app.schemas.analytics import (
    AnalyticsSummary,
    MuscleGroupGap,
    MuscleGroupVolume,
    RecentPr,
    WeekVolume,
)
from app.units import mark_kg, set_kind, to_kg

router = APIRouter(prefix="/analytics", tags=["analytics"])

TREND_WEEKS = 8
PR_WINDOW_DAYS = 30


def _set_unit(workout_set: models.WorkoutSet, exercise: models.Exercise | None) -> str:
    return workout_set.unit or (exercise.unit if exercise is not None else "kg")


def _recent_prs(
    workouts: list[models.Workout],
    exercises_by_id: dict[int, models.Exercise],
    since: date,
) -> list[RecentPr]:
    """Records set on or after `since`, newest first.

    Same criteria as the live badges in the app: a weight PR beats the heaviest
    previous set, a volume PR beats the best previous weight x reps set. Only the
    best set of each workout counts, and the first session of an exercise is a
    baseline, not a record. Each kind (machine, dumbbells, bodyweight...) has its own.
    """
    Key = tuple[int, str]
    best_weight: dict[Key, float] = {}
    best_volume: dict[Key, float] = {}
    prs: list[RecentPr] = []

    for workout in sorted(workouts, key=lambda w: (w.date, w.id)):
        sets_by_key: dict[Key, list[tuple[float, float, models.WorkoutSet]]] = {}
        for workout_set in workout.sets:
            if workout_set.reps <= 0 or workout_set.is_warmup or workout_set.is_drop:
                continue
            exercise = exercises_by_id.get(workout_set.exercise_id)
            unit = _set_unit(workout_set, exercise)
            sets_by_key.setdefault(
                (workout_set.exercise_id, set_kind(unit, workout_set.equipment)), []
            ).append(
                (
                    mark_kg(workout_set.weight, unit, workout_set.bw_extra),
                    to_kg(workout_set.weight, unit) * workout_set.reps,
                    workout_set,
                )
            )

        for key, sets in sets_by_key.items():
            exercise_id = key[0]
            # max() keeps the first set on ties.
            top_weight = max(sets, key=lambda s: s[0])
            top_volume = max(sets, key=lambda s: s[1])
            previous_weight = best_weight.get(key)
            previous_volume = best_volume.get(key)

            is_weight_pr = previous_weight is not None and top_weight[0] > previous_weight
            is_volume_pr = bool(previous_volume) and top_volume[1] > previous_volume

            exercise = exercises_by_id.get(exercise_id)
            if workout.date >= since and exercise is not None and (is_weight_pr or is_volume_pr):
                record = (top_weight if is_weight_pr else top_volume)[2]
                prs.append(
                    RecentPr(
                        exercise_id=exercise_id,
                        exercise_name=exercise.name,
                        equipment=record.equipment,
                        bw_extra=record.bw_extra,
                        date=workout.date,
                        weight=record.weight,
                        unit=_set_unit(record, exercise),
                        reps=record.reps,
                        is_weight_pr=is_weight_pr,
                        is_volume_pr=is_volume_pr,
                    )
                )

            best_weight[key] = (
                top_weight[0] if previous_weight is None else max(previous_weight, top_weight[0])
            )
            best_volume[key] = max(previous_volume or 0.0, top_volume[1])

    prs.reverse()
    return prs


@router.get("/summary", response_model=AnalyticsSummary)
def get_analytics_summary(
    db: Session = Depends(get_db),
    client_date: date | None = Query(None, alias="date"),
) -> AnalyticsSummary:
    exercises_by_id: dict[int, models.Exercise] = {e.id: e for e in db.query(models.Exercise).all()}

    # El contenedor va en UTC: manda la fecha del móvil.
    today = client_date or date.today()
    week_start = today - timedelta(days=6)

    tonnage_by_group: dict[str, float] = {group: 0.0 for group in MUSCLE_GROUPS}
    # Rolling 7-day windows ending today; index 0 is the current one.
    trend_tonnage = [0.0] * TREND_WEEKS
    trend_workouts = [0] * TREND_WEEKS
    latest_date_by_group: dict[str, date] = {}

    workouts = (
        db.query(models.Workout).options(selectinload(models.Workout.sets)).all()
    )
    for workout in workouts:
        if workout.date > today:
            # Fecha futura (alcanzable vía POST /workouts, que no la valida):
            # se ignora por completo, no solo se clampa.
            continue

        in_week = workout.date >= week_start
        weeks_ago = (today - workout.date).days // 7
        if weeks_ago < TREND_WEEKS:
            trend_workouts[weeks_ago] += 1

        for workout_set in workout.sets:
            if workout_set.is_warmup:
                continue
            exercise = exercises_by_id.get(workout_set.exercise_id)
            group = exercise.muscle_group_primary if exercise is not None else None
            unit = _set_unit(workout_set, exercise)
            # El tonelaje semanal y por grupo siempre se expresa en kg:
            # lb se convierte; kg y bw (kg resueltos al loguear) se usan tal cual.
            tonnage = to_kg(workout_set.weight, unit) * workout_set.reps

            if weeks_ago < TREND_WEEKS:
                trend_tonnage[weeks_ago] += tonnage

            if group is None:
                # No clasificado: cuenta para week_tonnage (arriba) pero no
                # para ningún volume_by_muscle/days_since_trained por grupo.
                continue

            if group in latest_date_by_group:
                latest_date_by_group[group] = max(latest_date_by_group[group], workout.date)
            else:
                latest_date_by_group[group] = workout.date

            if in_week:
                tonnage_by_group[group] = tonnage_by_group.get(group, 0.0) + tonnage

    volume_by_muscle = [
        MuscleGroupVolume(muscle_group=group, tonnage=tonnage_by_group.get(group, 0.0))
        for group in MUSCLE_GROUPS
    ]
    days_since_trained = [
        MuscleGroupGap(
            muscle_group=group,
            days_since_trained=(today - latest_date_by_group[group]).days
            if group in latest_date_by_group
            else None,
        )
        for group in MUSCLE_GROUPS
    ]

    return AnalyticsSummary(
        week_tonnage=trend_tonnage[0],
        volume_by_muscle=volume_by_muscle,
        days_since_trained=days_since_trained,
        weekly_tonnage=[
            WeekVolume(
                start=today - timedelta(days=7 * i + 6),
                end=today - timedelta(days=7 * i),
                tonnage=trend_tonnage[i],
                workouts=trend_workouts[i],
            )
            for i in reversed(range(TREND_WEEKS))
        ],
        recent_prs=_recent_prs(
            [w for w in workouts if w.date <= today],
            exercises_by_id,
            since=today - timedelta(days=PR_WINDOW_DAYS - 1),
        ),
    )

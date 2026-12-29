"""Crea una base de datos con tres meses inventados, para las capturas de la web.

Desde backend/:  uv run python ../tools/visual/demo.py <ruta.db>
No toca laystra.db: la ruta es obligatoria y no puede existir.
"""

import os
import random
import sys
from datetime import date, timedelta
from pathlib import Path

path = Path(sys.argv[1]).resolve()
if path.exists():
    sys.exit(f"{path} ya existe: bórrala o usa otra ruta")
os.environ["LAYSTRA_DB_PATH"] = str(path)
sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "backend"))

from app import models as m  # noqa: E402
from app.db import SessionLocal, init_db  # noqa: E402
from app.seed import seed_if_empty  # noqa: E402
from app.services.habits import ensure_builtin_habits  # noqa: E402

random.seed(7)
today = date.today()
monday = today - timedelta(days=today.weekday())

# (ejercicio, series, reps, peso inicial, subida, cada cuántas semanas sube)
ROUTINES = {
    "Empuje": ("atenea", [
        ("Press banca", 4, 8, 60, 2.5, 3),
        ("Press inclinado unilateral", 3, 10, 18, 2, 4),
        ("Elevaciones laterales", 3, 12, 8, 1, 5),
        ("Triceps sobre cabeza", 3, 12, 16, 2, 4),
    ]),
    "Tirón": ("heracles", [
        ("Dominadas", 4, 8, 72, 0, 1),
        ("Remo con barra", 4, 10, 50, 2.5, 2),
        ("Facepull", 3, 15, 15, 2.5, 5),
        ("Curl martillo", 3, 12, 12, 1, 4),
    ]),
    "Pierna": ("corredor", [
        ("Sentadilla", 4, 8, 75, 5, 3),
        ("Peso muerto rumano", 3, 10, 60, 5, 4),
        ("Sentadilla búlgara", 3, 10, 14, 2, 4),
        ("Gemelo de pie", 4, 15, 40, 5, 5),
    ]),
}
WEEK = {0: "Empuje", 1: "Tirón", 3: "Pierna", 4: "Empuje", 5: "Tirón"}

init_db()
with SessionLocal() as db:
    seed_if_empty(db)
    ensure_builtin_habits(db)
    db.query(m.ScheduleEntry).delete()
    for routine in db.query(m.Routine).all():
        db.delete(routine)
    db.flush()

    ids = {e.name: e.id for e in db.query(m.Exercise)}
    units = {e.name: e.unit for e in db.query(m.Exercise)}
    routines = {}
    for name, (figure, plan) in ROUTINES.items():
        routines[name] = m.Routine(name=name, figure=figure, exercises=[
            m.RoutineExercise(exercise_id=ids[ex], target_sets=sets, order=i)
            for i, (ex, sets, *_rest) in enumerate(plan)
        ])
        db.add(routines[name])
    db.flush()
    for day in range(7):
        db.add(m.ScheduleEntry(day=day, routine_id=routines[WEEK[day]].id if day in WEEK else None))

    first = monday - timedelta(weeks=12)
    day = first
    while day < today:
        name = WEEK.get(day.weekday())
        week = (day - first).days // 7
        if name and random.random() > 0.08:
            sets = []
            for ex, n, reps, start, step, every in ROUTINES[name][1]:
                weight = start + step * (week // every)
                for i in range(n):
                    sets.append(m.WorkoutSet(
                        exercise_id=ids[ex], unit=units[ex], weight=weight, order=len(sets),
                        reps=reps - i // 2 + (week % every) // 2 + random.choice([0, 0, 1]),
                        rest_seconds=None if not sets else random.choice([75, 90, 95, 120]),
                        effort=random.choice([2, 3, 3, 4]),
                    ))
            db.add(m.Workout(date=day, routine_id=routines[name].id, sets=sets,
                             duration_seconds=random.randint(47, 66) * 60))
        day += timedelta(days=1)

    db.query(m.WaterEntry).delete()
    db.add_all([
        m.WaterEntry(date=today, ml=1000, container_name="Botella grande"),
        m.WaterEntry(date=today, ml=500, container_name="Botella"),
        m.WaterEntry(date=today, ml=250, container_name="Vaso"),
    ])
    for n in range(1, 7):
        db.add(m.WaterEntry(date=today - timedelta(days=n), ml=random.choice([1750, 2250, 2500, 2750])))
    db.add(m.BodyMetric(date=today - timedelta(days=2), weight=72))
    db.add(m.StepsDay(date=today, steps=6240))
    for habit in db.query(m.Habit):
        habit.active = True
        if habit.kind == "steps":
            habit.target = 8000
    creatine = m.Habit(name="Creatina", kind="check", position=2)
    stretch = m.Habit(name="Estirar", kind="check", position=3)
    db.add_all([creatine, stretch])
    db.flush()
    db.add(m.HabitLog(habit_id=creatine.id, date=today, value=1))
    db.add_all([
        m.Goal(text="Carrera de 10 km", target_date=today + timedelta(days=26)),
        m.Goal(text="Ruta por la sierra", target_date=today + timedelta(days=54)),
        m.Goal(text="Press banca con 80 kg", target_date=today + timedelta(days=90)),
        m.Goal(text="Primera dominada con lastre", done=True),
        m.Goal(text="Un mes sin faltar", done=True),
    ])
    db.commit()
    print("Entrenos:", db.query(m.Workout).count(), "->", path)

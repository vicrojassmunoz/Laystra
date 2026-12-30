import sqlite3

from fastapi.testclient import TestClient
from sqlalchemy import create_engine, text

from app.db import Base, _add_missing_columns, _backfill_workout_set_equipment

BODY = {"name": "Curl predicador", "muscle_group_primary": "Bíceps"}


def _exercise(client: TestClient, **extra) -> int:
    return client.post("/exercises", json={**BODY, **extra}).json()["id"]


def _workout(client: TestClient, day: str, *sets: dict) -> dict:
    rows = [{"reps": 8, "order": i, **s} for i, s in enumerate(sets)]
    response = client.post("/workouts", json={"date": day, "sets": rows})
    assert response.status_code == 201, response.text
    return response.json()


def test_set_keeps_its_equipment_and_inherits_the_exercise_one(client: TestClient) -> None:
    curl = _exercise(client, equipment="machine")
    sets = _workout(
        client,
        "2026-12-26",
        {"exercise_id": curl, "weight": 23},
        {"exercise_id": curl, "weight": 10, "equipment": "dumbbell"},
    )["sets"]
    assert [s["equipment"] for s in sets] == ["machine", "dumbbell"]
    # Cambiar el habitual no reescribe lo hecho.
    client.put(f"/exercises/{curl}", json={**BODY, "equipment": "barbell"})
    (workout,) = client.get("/workouts").json()
    assert [s["equipment"] for s in workout["sets"]] == ["machine", "dumbbell"]


def test_naming_the_equipment_later_fills_only_what_had_none(client: TestClient) -> None:
    curl = _exercise(client)
    _workout(
        client,
        "2026-12-26",
        {"exercise_id": curl, "weight": 23},
        {"exercise_id": curl, "weight": 10, "equipment": "dumbbell"},
        {"exercise_id": curl, "weight": 70, "unit": "bw"},
    )
    client.put(f"/exercises/{curl}", json={**BODY, "equipment": "machine"})
    (workout,) = client.get("/workouts").json()
    assert [s["equipment"] for s in workout["sets"]] == ["machine", "dumbbell", None]


def test_bodyweight_extra_only_with_bodyweight(client: TestClient) -> None:
    dips = _exercise(client, unit="bw")
    sets = _workout(
        client,
        "2026-12-22",
        {"exercise_id": dips, "weight": 17, "bw_extra": -53, "equipment": "machine"},
        {"exercise_id": dips, "weight": 12, "unit": "kg", "bw_extra": 5},
    )["sets"]
    assert [(s["weight"], s["bw_extra"], s["equipment"]) for s in sets] == [(17, -53, None), (12, None, None)]


def test_progress_and_records_do_not_mix_equipment(client: TestClient) -> None:
    curl = _exercise(client, equipment="machine")
    _workout(client, "2026-12-01", {"exercise_id": curl, "weight": 10, "equipment": "dumbbell"})
    # Más peso, pero en máquina: primera vez, no es récord.
    _workout(client, "2026-12-05", {"exercise_id": curl, "weight": 23})
    _workout(
        client,
        "2026-12-10",
        {"exercise_id": curl, "weight": 12, "equipment": "dumbbell"},
        {"exercise_id": curl, "weight": 20},
    )
    points = client.get(f"/exercises/{curl}/progress").json()["points"]
    assert [(p["equipment"], p["best_weight"]) for p in points] == [
        ("dumbbell", 10), ("machine", 23), ("dumbbell", 12), ("machine", 20),
    ]
    prs = client.get("/analytics/summary?date=2026-12-10").json()["recent_prs"]
    assert [(p["equipment"], p["weight"]) for p in prs] == [("dumbbell", 12)]


def test_less_assistance_is_a_record_and_a_heavier_body_is_not(client: TestClient) -> None:
    dips = _exercise(client, unit="bw")
    _workout(client, "2026-12-01", {"exercise_id": dips, "weight": 30, "bw_extra": -40})
    # La báscula sube 2 kg con la misma ayuda, y menos reps: nada.
    _workout(client, "2026-12-03", {"exercise_id": dips, "weight": 32, "bw_extra": -40, "reps": 7})
    _workout(client, "2026-12-05", {"exercise_id": dips, "weight": 40, "bw_extra": -30, "reps": 3})
    prs = client.get("/analytics/summary?date=2026-12-05").json()["recent_prs"]
    assert [(p["bw_extra"], p["is_weight_pr"]) for p in prs] == [(-30, True)]
    points = client.get(f"/exercises/{dips}/progress").json()["points"]
    assert [p["bw_extra"] for p in points] == [-40, -40, -30]


def test_old_sets_inherit_the_equipment_once(tmp_path) -> None:
    path = tmp_path / "old.db"
    engine = create_engine(f"sqlite:///{path}")
    Base.metadata.create_all(engine)
    raw = sqlite3.connect(path)
    raw.execute("ALTER TABLE workout_sets DROP COLUMN equipment")
    raw.execute("ALTER TABLE workout_sets DROP COLUMN bw_extra")
    raw.execute("INSERT INTO exercises (id, user_id, name, unit, equipment) VALUES (1, 1, 'Curl', 'kg', 'dumbbells')")
    raw.execute("INSERT INTO workouts (id, user_id, date) VALUES (1, 1, '2026-12-26')")
    raw.executemany(
        'INSERT INTO workout_sets (id, workout_id, exercise_id, weight, reps, "order", unit) VALUES (?, 1, 1, ?, 8, 0, ?)',
        [(1, 18, "kg"), (2, 70, "bw")],
    )
    raw.commit()
    raw.close()
    for _ in range(2):
        _add_missing_columns(engine)
        _backfill_workout_set_equipment(engine)
    with engine.connect() as db:
        rows = db.execute(text("SELECT weight, equipment, bw_extra FROM workout_sets ORDER BY id")).fetchall()
    assert rows == [(18, "dumbbells", None), (70, None, None)]

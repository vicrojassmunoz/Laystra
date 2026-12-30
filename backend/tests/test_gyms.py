import sqlite3

from fastapi.testclient import TestClient
from sqlalchemy import create_engine, text

from app.db import Base, _add_missing_columns
from tests.test_workouts import _parse_export_csv

SET = {"exercise_id": 1, "weight": 40, "reps": 8, "order": 0}


def _gym(client: TestClient, name: str = "SFA") -> int:
    return client.post("/gyms", json={"name": name}).json()["id"]


def test_gym_crud_and_duplicates(client: TestClient) -> None:
    assert client.get("/gyms").json() == []
    created = client.post("/gyms", json={"name": " Café "})
    assert created.status_code == 201
    gym = created.json()
    assert gym["name"] == "Café"
    assert client.post("/gyms", json={"name": "CAFÉ"}).status_code == 409
    assert client.post("/gyms", json={"name": "  "}).status_code == 422
    # Cambiarle solo las mayúsculas no es un duplicado.
    assert client.put(f"/gyms/{gym['id']}", json={"name": "CAFÉ"}).json()["name"] == "CAFÉ"
    assert client.delete(f"/gyms/{gym['id']}").status_code == 204
    assert client.delete(f"/gyms/{gym['id']}").status_code == 404
    assert client.put("/gyms/99", json={"name": "X"}).status_code == 404


def test_workout_keeps_its_gym_when_put_omits_it(client: TestClient) -> None:
    gym_id = _gym(client)
    body = {"date": "2026-12-30", "sets": [SET]}
    workout = client.post("/workouts", json={**body, "gym_id": gym_id}).json()
    assert workout["gym_id"] == gym_id
    url = f"/workouts/{workout['id']}"
    assert client.put(url, json=body).json()["gym_id"] == gym_id
    assert client.put(url, json={**body, "gym_id": 99}).status_code == 404
    assert client.put(url, json={**body, "gym_id": None}).json()["gym_id"] is None


def test_workout_in_a_deleted_gym_is_saved_without_it(client: TestClient) -> None:
    gym_id = _gym(client)
    body = {"date": "2026-12-30", "gym_id": gym_id, "sets": [SET]}
    before = client.post("/workouts", json=body).json()
    client.delete(f"/gyms/{gym_id}")
    assert client.get(f"/workouts/{before['id']}").json()["gym_id"] is None
    after = client.post("/workouts", json=body)
    assert after.status_code == 201
    assert after.json()["gym_id"] is None


def test_retry_without_gym_keeps_it(client: TestClient) -> None:
    gym_id = _gym(client)
    body = {"date": "2026-12-30", "client_id": "abcdefgh", "sets": [SET]}
    client.post("/workouts", json={**body, "gym_id": gym_id})
    assert client.post("/workouts", json=body).json()["gym_id"] == gym_id


def test_equipment_is_optional_and_kept_when_put_omits_it(client: TestClient) -> None:
    body = {"name": "Curl", "muscle_group_primary": "Bíceps"}
    assert client.post("/exercises", json=body).json()["equipment"] is None
    exercise = client.post("/exercises", json={**body, "equipment": "dumbbells"}).json()
    assert exercise["equipment"] == "dumbbells"
    url = f"/exercises/{exercise['id']}"
    assert client.put(url, json=body).json()["equipment"] == "dumbbells"
    assert client.put(url, json={**body, "equipment": None}).json()["equipment"] is None
    assert client.put(url, json={**body, "equipment": "rocket"}).status_code == 422


def test_equipment_and_gym_reach_export_progress_and_records(client: TestClient) -> None:
    gym_id = _gym(client, "=SFA")
    exercise = client.get("/exercises").json()[0]
    client.put(
        "/exercises/1",
        json={"name": exercise["name"], "muscle_group_primary": exercise["muscle_group_primary"], "equipment": "dumbbells"},
    )
    for day, weight in (("2026-12-29", 40), ("2026-12-30", 45)):
        client.post("/workouts", json={"date": day, "gym_id": gym_id, "sets": [{**SET, "weight": weight}]})
    header, first, *_ = _parse_export_csv(client.get("/workouts/export").content)
    assert dict(zip(header, first))["gym"] == "'=SFA"
    assert dict(zip(header, first))["equipment"] == "dumbbells"
    assert client.get("/exercises/1/progress").json()["equipment"] == "dumbbells"
    summary = client.get("/analytics/summary", params={"date": "2026-12-30"}).json()
    assert summary["recent_prs"][0]["equipment"] == "dumbbells"


def test_old_database_gains_gym_and_equipment(tmp_path) -> None:
    path = tmp_path / "old.db"
    conn = sqlite3.connect(path)
    conn.execute("CREATE TABLE workouts (id INTEGER PRIMARY KEY, date DATE NOT NULL)")
    conn.execute("CREATE TABLE exercises (id INTEGER PRIMARY KEY, name TEXT NOT NULL)")
    conn.execute("INSERT INTO workouts VALUES (1, '2026-12-22')")
    conn.execute("INSERT INTO exercises VALUES (1, 'Curl')")
    conn.commit()
    conn.close()
    engine = create_engine(f"sqlite:///{path}")
    for _ in range(2):
        Base.metadata.create_all(bind=engine)
        _add_missing_columns(target_engine=engine)
    with engine.connect() as db:
        db.execute(text("PRAGMA foreign_keys=ON"))
        assert db.execute(text("SELECT id, gym_id FROM workouts")).fetchall() == [(1, None)]
        assert db.execute(text("SELECT id, equipment FROM exercises")).fetchall() == [(1, None)]
        # También en una base antigua, borrar el espacio suelta sus entrenos.
        db.execute(text("INSERT INTO users (id, username) VALUES (1, 'ana')"))
        db.execute(text("INSERT INTO gyms (id, name, user_id) VALUES (1, 'SFA', 1)"))
        db.execute(text("UPDATE workouts SET gym_id = 1"))
        db.execute(text("DELETE FROM gyms"))
        assert db.execute(text("SELECT gym_id FROM workouts")).fetchall() == [(None,)]

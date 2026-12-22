import csv
import io

import pytest
from sqlalchemy import event, inspect

from app.db import _ensure_workout_set_indexes
from tests.conftest import engine as test_engine

WORKOUT = '{"date":"2026-12-01","sets":[{"exercise_id":1,"weight":%s,"reps":%s,"order":0}]}'
JSON = {"content-type": "application/json"}


def _workout(**extra):
    return {"date": "2026-12-01", "sets": [{"exercise_id": 1, "weight": 80, "reps": 5, "order": 0}], **extra}


@pytest.mark.parametrize("weight,reps", [("Infinity", "1"), ("NaN", "1"), ("1", "1" + "0" * 30)])
def test_workout_rejects_impossible_numbers(client, weight, reps):
    response = client.post("/workouts", content=WORKOUT % (weight, reps), headers=JSON)
    assert response.status_code == 422
    assert client.get("/workouts").json() == []


def test_body_metric_rejects_infinity(client):
    body = '{"date":"2026-12-01","weight":Infinity}'
    assert client.post("/body-metrics", content=body, headers=JSON).status_code == 422


@pytest.mark.parametrize(
    "url",
    ["/steps?days=90&end=0001-01-01", "/water/history?days=90&end=0001-01-01", f"/workouts/{10**30}"],
)
def test_out_of_range_values_are_not_a_server_error(client, url):
    assert client.get(url).status_code == 422


@pytest.mark.parametrize(
    "url,body",
    [
        ("/exercises", {"name": "a" * 101, "muscle_group_primary": "Pecho"}),
        ("/routines", {"name": "   ", "exercises": []}),
        ("/routines", {"name": "a" * 101, "exercises": []}),
        ("/goals", {"text": "a" * 501}),
    ],
)
def test_text_limits(client, url, body):
    assert client.post(url, json=body).status_code == 422


def test_csv_exports_neutralise_formulas(client):
    client.post("/workouts", json=_workout(notes='=HYPERLINK("http://x")'))
    client.post("/water/entries", json={"date": "2026-12-01", "ml": 250, "container_name": "@SUM(1)"})

    workouts = list(csv.reader(io.StringIO(client.get("/workouts/export").text)))
    water = list(csv.reader(io.StringIO(client.get("/water/export").text)))
    assert workouts[1][workouts[0].index("notes")] == """'=HYPERLINK("http://x")"""
    assert water[1][-1] == "'@SUM(1)"


@pytest.mark.parametrize("url", ["/workouts", "/exercises/1/progress"])
def test_query_count_does_not_grow_with_history(client, url):
    def count_queries():
        statements = []
        listener = lambda *args: statements.append(args[2])
        event.listen(test_engine, "before_cursor_execute", listener)
        try:
            assert client.get(url).status_code == 200
        finally:
            event.remove(test_engine, "before_cursor_execute", listener)
        return len(statements)

    client.post("/workouts", json=_workout())
    with_one = count_queries()
    for _ in range(10):
        client.post("/workouts", json=_workout())
    assert count_queries() == with_one


def test_workout_set_indexes_are_created_on_existing_databases(client):
    _ensure_workout_set_indexes(test_engine)
    _ensure_workout_set_indexes(test_engine)
    names = {index["name"] for index in inspect(test_engine).get_indexes("workout_sets")}
    assert {"ix_workout_sets_workout_id", "ix_workout_sets_exercise_id"} <= names


@pytest.mark.parametrize(
    "origin,allowed",
    [("http://localhost:8081", True), ("http://192.168.1.130:8081", True), ("https://evil.example", False),
     ("http://localhost.evil.example", False)],
)
def test_cors_only_allows_local_origins(client, origin, allowed):
    response = client.get("/health", headers={"Origin": origin})
    assert (response.headers.get("access-control-allow-origin") == origin) is allowed

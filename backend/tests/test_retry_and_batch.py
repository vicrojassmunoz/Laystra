def _payload(reps=5, client_id="abcdefgh-1"):
    return {
        "date": "2026-12-01",
        "client_id": client_id,
        "sets": [{"exercise_id": 1, "weight": 80, "reps": reps, "order": 0}],
    }


def test_retrying_a_save_does_not_duplicate_the_workout(client):
    first = client.post("/workouts", json=_payload(reps=5)).json()
    second = client.post("/workouts", json=_payload(reps=6)).json()

    assert second["id"] == first["id"]
    stored = client.get("/workouts").json()
    assert len(stored) == 1
    assert [s["reps"] for s in stored[0]["sets"]] == [6]


def test_different_or_missing_client_ids_create_separate_workouts(client):
    client.post("/workouts", json=_payload(client_id="abcdefgh-1"))
    client.post("/workouts", json=_payload(client_id="abcdefgh-2"))
    client.post("/workouts", json=_payload(client_id=None))
    client.post("/workouts", json=_payload(client_id=None))
    assert len(client.get("/workouts").json()) == 4


def test_batch_progress_matches_the_single_endpoint(client):
    client.post("/workouts", json=_payload())
    batch = client.get("/exercises/progress?ids=1&ids=2&ids=9999").json()

    assert batch == [client.get(f"/exercises/{i}/progress").json() for i in (1, 2)]

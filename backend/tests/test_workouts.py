import csv
import io

from fastapi.testclient import TestClient

_EXPORT_HEADER = [
    "date",
    "exercise",
    "weight",
    "reps",
    "set_order",
    "unit",
    "superset_group",
    "notes",
    "rest_seconds",
    "warmup",
    "drop",
    "effort",
    "target_reps",
    "suggested_weight",
    "gym",
    "equipment",
    "bw_extra",
]


def _parse_export_csv(content: bytes) -> list[list[str]]:
    text = content.decode("utf-8-sig")
    return list(csv.reader(io.StringIO(text)))


def test_list_workouts_empty_initially(client: TestClient) -> None:
    response = client.get("/workouts")

    assert response.status_code == 200
    assert response.json() == []


def test_create_and_fetch_workout(client: TestClient) -> None:
    exercise_id = client.get("/exercises").json()[0]["id"]

    create_response = client.post(
        "/workouts",
        json={
            "date": "2026-08-09",
            "sets": [
                {"exercise_id": exercise_id, "weight": 60, "reps": 8, "order": 0},
                {"exercise_id": exercise_id, "weight": 62.5, "reps": 6, "order": 1},
            ],
        },
    )

    assert create_response.status_code == 201
    workout = create_response.json()
    assert len(workout["sets"]) == 2

    get_response = client.get(f"/workouts/{workout['id']}")
    assert get_response.status_code == 200
    assert get_response.json()["id"] == workout["id"]

    listed = client.get("/workouts").json()
    assert listed[0]["id"] == workout["id"]


def test_create_workout_with_unknown_exercise_is_404(client: TestClient) -> None:
    response = client.post(
        "/workouts",
        json={"date": "2026-08-09", "sets": [{"exercise_id": 9999, "weight": 10, "reps": 5, "order": 0}]},
    )

    assert response.status_code == 404


def test_negative_reps_is_rejected(client: TestClient) -> None:
    exercise_id = client.get("/exercises").json()[0]["id"]

    response = client.post(
        "/workouts",
        json={"date": "2026-08-09", "sets": [{"exercise_id": exercise_id, "weight": 10, "reps": -1, "order": 0}]},
    )

    assert response.status_code == 422


def test_get_unknown_workout_is_404(client: TestClient) -> None:
    response = client.get("/workouts/9999")

    assert response.status_code == 404


def test_update_workout_changes_sets(client: TestClient) -> None:
    exercise_id = client.get("/exercises").json()[0]["id"]

    create_response = client.post(
        "/workouts",
        json={
            "date": "2026-08-09",
            "sets": [{"exercise_id": exercise_id, "weight": 60, "reps": 8, "order": 0}],
        },
    )
    workout_id = create_response.json()["id"]

    update_response = client.put(
        f"/workouts/{workout_id}",
        json={
            "date": "2026-08-10",
            "sets": [
                {"exercise_id": exercise_id, "weight": 65, "reps": 5, "order": 0},
                {"exercise_id": exercise_id, "weight": 67.5, "reps": 3, "order": 1},
            ],
        },
    )

    assert update_response.status_code == 200
    updated = update_response.json()
    assert updated["date"] == "2026-08-10"
    assert len(updated["sets"]) == 2
    assert updated["sets"][0]["weight"] == 65
    assert updated["sets"][0]["reps"] == 5

    get_response = client.get(f"/workouts/{workout_id}")
    assert get_response.status_code == 200
    fetched = get_response.json()
    assert len(fetched["sets"]) == 2
    assert fetched["sets"][1]["weight"] == 67.5


def test_update_unknown_workout_is_404(client: TestClient) -> None:
    exercise_id = client.get("/exercises").json()[0]["id"]

    response = client.put(
        "/workouts/9999",
        json={
            "date": "2026-08-09",
            "sets": [{"exercise_id": exercise_id, "weight": 10, "reps": 5, "order": 0}],
        },
    )

    assert response.status_code == 404


def test_update_workout_with_unknown_exercise_is_404(client: TestClient) -> None:
    exercise_id = client.get("/exercises").json()[0]["id"]

    create_response = client.post(
        "/workouts",
        json={
            "date": "2026-08-09",
            "sets": [{"exercise_id": exercise_id, "weight": 60, "reps": 8, "order": 0}],
        },
    )
    workout_id = create_response.json()["id"]

    response = client.put(
        f"/workouts/{workout_id}",
        json={"date": "2026-08-09", "sets": [{"exercise_id": 9999, "weight": 10, "reps": 5, "order": 0}]},
    )

    assert response.status_code == 404


def test_delete_workout(client: TestClient) -> None:
    exercise_id = client.get("/exercises").json()[0]["id"]

    create_response = client.post(
        "/workouts",
        json={
            "date": "2026-08-09",
            "sets": [{"exercise_id": exercise_id, "weight": 60, "reps": 8, "order": 0}],
        },
    )
    workout_id = create_response.json()["id"]

    delete_response = client.delete(f"/workouts/{workout_id}")
    assert delete_response.status_code == 204
    assert delete_response.content == b""

    get_response = client.get(f"/workouts/{workout_id}")
    assert get_response.status_code == 404


def test_delete_unknown_workout_is_404(client: TestClient) -> None:
    response = client.delete("/workouts/9999")

    assert response.status_code == 404


def test_create_workout_with_superset_group_persists_and_reads_back(client: TestClient) -> None:
    exercise_ids = [e["id"] for e in client.get("/exercises").json()[:2]]

    response = client.post(
        "/workouts",
        json={
            "date": "2026-08-09",
            "sets": [
                {"exercise_id": exercise_ids[0], "weight": 40, "reps": 10, "order": 0, "superset_group": 1},
                {"exercise_id": exercise_ids[1], "weight": 20, "reps": 12, "order": 1, "superset_group": 1},
                {"exercise_id": exercise_ids[0], "weight": 40, "reps": 8, "order": 2, "superset_group": 2},
                {"exercise_id": exercise_ids[1], "weight": 20, "reps": 10, "order": 3, "superset_group": 2},
            ],
        },
    )

    assert response.status_code == 201
    body = response.json()
    assert [s["superset_group"] for s in body["sets"]] == [1, 1, 2, 2]

    refetched = client.get(f"/workouts/{body['id']}").json()
    assert [s["superset_group"] for s in refetched["sets"]] == [1, 1, 2, 2]


def test_create_free_workout_with_superset_group_persists(client: TestClient) -> None:
    exercise_ids = [e["id"] for e in client.get("/exercises").json()[:2]]

    response = client.post(
        "/workouts",
        json={
            "date": "2026-08-09",
            "routine_id": None,
            "sets": [
                {"exercise_id": exercise_ids[0], "weight": 40, "reps": 10, "order": 0, "superset_group": 1},
                {"exercise_id": exercise_ids[1], "weight": 20, "reps": 12, "order": 1, "superset_group": 1},
            ],
        },
    )

    assert response.status_code == 201
    assert [s["superset_group"] for s in response.json()["sets"]] == [1, 1]


def test_create_workout_with_superset_group_on_single_exercise_is_400(client: TestClient) -> None:
    exercise_id = client.get("/exercises").json()[0]["id"]

    response = client.post(
        "/workouts",
        json={
            "date": "2026-08-09",
            "sets": [
                {"exercise_id": exercise_id, "weight": 40, "reps": 10, "order": 0, "superset_group": 1},
                {"exercise_id": exercise_id, "weight": 40, "reps": 8, "order": 1, "superset_group": 1},
            ],
        },
    )

    assert response.status_code == 400
    assert "superset_group 1" in response.json()["detail"]


def test_update_workout_with_superset_group_on_single_exercise_is_400(client: TestClient) -> None:
    exercise_id = client.get("/exercises").json()[0]["id"]

    create_response = client.post(
        "/workouts",
        json={
            "date": "2026-08-09",
            "sets": [{"exercise_id": exercise_id, "weight": 60, "reps": 8, "order": 0}],
        },
    )
    workout_id = create_response.json()["id"]

    response = client.put(
        f"/workouts/{workout_id}",
        json={
            "date": "2026-08-09",
            "sets": [{"exercise_id": exercise_id, "weight": 60, "reps": 8, "order": 0, "superset_group": 1}],
        },
    )

    assert response.status_code == 400


def test_loose_set_with_null_superset_group_behaves_as_before(client: TestClient) -> None:
    exercise_id = client.get("/exercises").json()[0]["id"]

    response = client.post(
        "/workouts",
        json={
            "date": "2026-08-09",
            "sets": [{"exercise_id": exercise_id, "weight": 60, "reps": 8, "order": 0}],
        },
    )

    assert response.status_code == 201
    assert response.json()["sets"][0]["superset_group"] is None


def test_progress_reflects_logged_workout(client: TestClient) -> None:
    exercise_id = client.get("/exercises").json()[0]["id"]
    client.post(
        "/workouts",
        json={
            "date": "2026-08-09",
            "sets": [{"exercise_id": exercise_id, "weight": 60, "reps": 8, "order": 0}],
        },
    )

    response = client.get(f"/exercises/{exercise_id}/progress")

    assert response.status_code == 200
    points = response.json()["points"]
    assert len(points) == 1
    assert points[0]["best_weight"] == 60
    assert points[0]["unit"] == client.get("/exercises").json()[0]["unit"]


def test_export_starts_with_bom_and_exact_header(client: TestClient) -> None:
    response = client.get("/workouts/export")

    assert response.status_code == 200
    assert response.content.startswith("\ufeff".encode("utf-8"))
    assert response.content.decode("utf-8").startswith("\ufeff" + ",".join(_EXPORT_HEADER))
    assert response.headers["content-type"].startswith("text/csv")
    assert response.headers["content-disposition"] == 'attachment; filename="laystra-workouts.csv"'


def test_export_one_workout_two_sets_distinct_exercises(client: TestClient) -> None:
    exercises = client.get("/exercises").json()[:2]

    create = client.post(
        "/workouts",
        json={
            "date": "2026-08-09",
            "sets": [
                {"exercise_id": exercises[0]["id"], "weight": 60, "reps": 8, "order": 0},
                {"exercise_id": exercises[1]["id"], "weight": 80, "reps": 5, "order": 1},
            ],
        },
    )
    assert create.status_code == 201

    response = client.get("/workouts/export")
    rows = _parse_export_csv(response.content)

    assert rows[0] == _EXPORT_HEADER
    assert len(rows) == 3
    assert rows[1] == [
        "2026-08-09",
        exercises[0]["name"],
        "60.0",
        "8",
        "0",
        exercises[0]["unit"],
        "",
        "",
        "",
        "",
        "",
        "",
        "",
        "",
        "",
        "",
        "",
    ]
    assert rows[2] == [
        "2026-08-09",
        exercises[1]["name"],
        "80.0",
        "5",
        "1",
        exercises[1]["unit"],
        "",
        "",
        "",
        "",
        "",
        "",
        "",
        "",
        "",
        "",
        "",
    ]


def test_export_empty_history_is_bom_and_header_only(client: TestClient) -> None:
    response = client.get("/workouts/export")

    assert response.content.startswith("\ufeff".encode("utf-8"))
    assert _parse_export_csv(response.content) == [_EXPORT_HEADER]


def test_export_superset_group_null_empty_and_int_as_string(client: TestClient) -> None:
    exercise_ids = [e["id"] for e in client.get("/exercises").json()[:2]]

    create = client.post(
        "/workouts",
        json={
            "date": "2026-08-09",
            "sets": [
                {"exercise_id": exercise_ids[0], "weight": 60, "reps": 8, "order": 0},
                {"exercise_id": exercise_ids[0], "weight": 40, "reps": 10, "order": 1, "superset_group": 3},
                {"exercise_id": exercise_ids[1], "weight": 20, "reps": 12, "order": 2, "superset_group": 3},
            ],
        },
    )
    assert create.status_code == 201

    rows = _parse_export_csv(client.get("/workouts/export").content)
    assert rows[1][6] == ""
    assert rows[2][6] == "3"
    assert rows[3][6] == "3"


def test_export_orders_newest_workout_first(client: TestClient) -> None:
    exercise_id = client.get("/exercises").json()[0]["id"]

    older = client.post(
        "/workouts",
        json={
            "date": "2026-08-09",
            "sets": [{"exercise_id": exercise_id, "weight": 60, "reps": 8, "order": 0}],
        },
    )
    newer = client.post(
        "/workouts",
        json={
            "date": "2026-08-15",
            "sets": [{"exercise_id": exercise_id, "weight": 70, "reps": 5, "order": 0}],
        },
    )
    assert older.status_code == 201
    assert newer.status_code == 201

    rows = _parse_export_csv(client.get("/workouts/export").content)
    assert [row[0] for row in rows[1:]] == ["2026-08-15", "2026-08-09"]
    assert [row[2] for row in rows[1:]] == ["70.0", "60.0"]


def test_workout_notes_roundtrip_and_blank_becomes_null(client: TestClient) -> None:
    exercise_id = client.get("/exercises").json()[0]["id"]
    sets = [{"exercise_id": exercise_id, "weight": 60, "reps": 8, "order": 0}]

    created = client.post(
        "/workouts", json={"date": "2026-10-01", "sets": sets, "notes": "  Me sentí fuerte  "}
    )
    assert created.status_code == 201
    assert created.json()["notes"] == "Me sentí fuerte"

    blank = client.post("/workouts", json={"date": "2026-10-02", "sets": sets, "notes": "   "})
    assert blank.json()["notes"] is None

    omitted = client.post("/workouts", json={"date": "2026-10-03", "sets": sets})
    assert omitted.json()["notes"] is None


def test_workout_notes_update_and_export(client: TestClient) -> None:
    exercise_id = client.get("/exercises").json()[0]["id"]
    sets = [{"exercise_id": exercise_id, "weight": 60, "reps": 8, "order": 0}]
    workout = client.post("/workouts", json={"date": "2026-10-01", "sets": sets}).json()

    updated = client.put(
        f"/workouts/{workout['id']}",
        json={"date": "2026-10-01", "sets": sets, "notes": "Hombro tocado"},
    )
    assert updated.status_code == 200
    assert updated.json()["notes"] == "Hombro tocado"
    assert client.get(f"/workouts/{workout['id']}").json()["notes"] == "Hombro tocado"

    rows = _parse_export_csv(client.get("/workouts/export").content)
    assert rows[1][7] == "Hombro tocado"

    cleared = client.put(f"/workouts/{workout['id']}", json={"date": "2026-10-01", "sets": sets})
    assert cleared.json()["notes"] is None


def test_workout_notes_too_long_is_422(client: TestClient) -> None:
    exercise_id = client.get("/exercises").json()[0]["id"]
    response = client.post(
        "/workouts",
        json={
            "date": "2026-10-01",
            "notes": "x" * 2001,
            "sets": [{"exercise_id": exercise_id, "weight": 60, "reps": 8, "order": 0}],
        },
    )
    assert response.status_code == 422


def test_create_workout_for_a_deleted_routine_is_saved_loose(client: TestClient) -> None:
    exercise_id = client.get("/exercises").json()[0]["id"]

    response = client.post(
        "/workouts",
        json={
            "date": "2026-08-09",
            "routine_id": 9999,
            "sets": [{"exercise_id": exercise_id, "weight": 10, "reps": 5, "order": 0}],
        },
    )

    assert response.status_code == 201
    assert response.json()["routine_id"] is None


def test_rest_seconds_is_saved_replaced_and_exported(client: TestClient) -> None:
    exercise_id = client.get("/exercises").json()[0]["id"]
    first = {"exercise_id": exercise_id, "weight": 60, "reps": 8, "order": 0}
    second = {**first, "order": 1, "rest_seconds": 100}
    payload = {"date": "2026-08-09", "sets": [first, second]}

    workout = client.post("/workouts", json=payload).json()
    assert [s["rest_seconds"] for s in workout["sets"]] == [None, 100]
    assert [row[8] for row in _parse_export_csv(client.get("/workouts/export").content)[1:]] == ["", "100"]

    second["rest_seconds"] = 120
    updated = client.put(f"/workouts/{workout['id']}", json=payload).json()
    assert [s["rest_seconds"] for s in updated["sets"]] == [None, 120]

    second["rest_seconds"] = -1
    assert client.put(f"/workouts/{workout['id']}", json=payload).status_code == 422


def test_warmup_sets_are_saved_but_do_not_count(client: TestClient) -> None:
    exercise_id = client.get("/exercises").json()[0]["id"]
    work = {"exercise_id": exercise_id, "weight": 60, "reps": 8, "order": 1}
    # Más pesada a propósito: si contara, se notaría en récords y volumen.
    warmup = {**work, "weight": 100, "order": 0, "is_warmup": True}
    payload = {"date": "2026-08-09", "sets": [warmup, work]}

    workout = client.post("/workouts", json=payload).json()
    assert [s["is_warmup"] for s in workout["sets"]] == [True, False]
    assert [row[9] for row in _parse_export_csv(client.get("/workouts/export").content)[1:]] == ["1", ""]

    [point] = client.get(f"/exercises/{exercise_id}/progress").json()["points"]
    assert (point["best_weight"], point["total_reps"], point["best_set_volume_kg"]) == (60, 8, 480)

    summary = client.get("/analytics/summary", params={"date": "2026-08-09"}).json()
    assert summary["week_tonnage"] == 480

    client.post("/workouts", json={"date": "2026-08-10", "sets": [{**work, "weight": 70}]})
    summary = client.get("/analytics/summary", params={"date": "2026-08-10"}).json()
    assert [(pr["weight"], pr["is_weight_pr"]) for pr in summary["recent_prs"]] == [(70, True)]


def test_exercise_with_only_warmups_has_no_progress_point(client: TestClient) -> None:
    exercise_id = client.get("/exercises").json()[0]["id"]
    warmup = {"exercise_id": exercise_id, "weight": 20, "reps": 10, "order": 0, "is_warmup": True}
    client.post("/workouts", json={"date": "2026-08-09", "sets": [warmup]})

    assert client.get(f"/exercises/{exercise_id}/progress").json()["points"] == []


def test_drops_add_volume_but_are_not_records(client: TestClient) -> None:
    exercise_id = client.get("/exercises").json()[0]["id"]
    main = {"exercise_id": exercise_id, "weight": 40, "reps": 8, "order": 0}
    # Con más volumen que la serie a propósito: si diera récord, se notaría.
    drop = {"exercise_id": exercise_id, "weight": 25, "reps": 20, "order": 1, "is_drop": True}
    client.post("/workouts", json={"date": "2026-08-09", "sets": [main]})
    workout = client.post("/workouts", json={"date": "2026-08-10", "sets": [main, drop]}).json()
    assert [s["is_drop"] for s in workout["sets"]] == [False, True]

    rows = _parse_export_csv(client.get("/workouts/export").content)
    assert [row[10] for row in rows] == ["drop", "", "1", ""]

    point = client.get(f"/exercises/{exercise_id}/progress").json()["points"][-1]
    assert (point["best_weight"], point["total_reps"], point["best_set_volume_kg"]) == (40, 28, 320)

    summary = client.get("/analytics/summary", params={"date": "2026-08-10"}).json()
    assert summary["week_tonnage"] == 320 + 320 + 500
    assert summary["recent_prs"] == []


def test_effort_is_optional_saved_and_exported(client: TestClient) -> None:
    exercise_id = client.get("/exercises").json()[0]["id"]
    rated = {"exercise_id": exercise_id, "weight": 40, "reps": 8, "order": 0, "effort": 4}
    plain = {"exercise_id": exercise_id, "weight": 40, "reps": 7, "order": 1}
    payload = {"date": "2026-08-09", "sets": [rated, plain]}

    workout = client.post("/workouts", json=payload).json()
    assert [s["effort"] for s in workout["sets"]] == [4, None]
    assert [row[11] for row in _parse_export_csv(client.get("/workouts/export").content)] == ["effort", "4", ""]

    rated["effort"] = 5
    assert client.put(f"/workouts/{workout['id']}", json=payload).json()["sets"][0]["effort"] == 5
    for invalid in (0, 6):
        rated["effort"] = invalid
        assert client.post("/workouts", json=payload).status_code == 422


def test_target_reps_and_suggested_weight_are_saved_and_exported(client: TestClient) -> None:
    exercise_id = client.get("/exercises").json()[0]["id"]
    planned = {"exercise_id": exercise_id, "weight": 25, "reps": 8, "order": 0, "target_reps": 10, "suggested_weight": 22.5}
    plain = {"exercise_id": exercise_id, "weight": 25, "reps": 7, "order": 1}
    payload = {"date": "2026-08-09", "sets": [planned, plain]}

    workout = client.post("/workouts", json=payload).json()
    assert [(s["target_reps"], s["suggested_weight"]) for s in workout["sets"]] == [(10, 22.5), (None, None)]
    rows = _parse_export_csv(client.get("/workouts/export").content)
    assert [row[12:] for row in rows] == [["target_reps", "suggested_weight", "gym", "equipment", "bw_extra"], ["10", "22.5", "", "", ""], ["", "", "", "", ""]]

    updated = client.put(f"/workouts/{workout['id']}", json=payload).json()
    assert updated["sets"][0]["suggested_weight"] == 22.5
    for field, invalid in (("target_reps", 0), ("suggested_weight", -1)):
        assert client.post("/workouts", json={**payload, "sets": [{**planned, field: invalid}]}).status_code == 422

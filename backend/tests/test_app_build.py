import json

import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.routers import app_build

BUILD_ID = "00000000-0000-4000-8000-000000000000"


@pytest.fixture
def build_file(tmp_path, monkeypatch):
    path = tmp_path / "app-build.json"
    monkeypatch.setattr(app_build, "BUILD_FILE", path)
    return path


def test_no_build_announced(build_file):
    response = TestClient(app).get("/app-build")
    assert (response.status_code, response.json()) == (200, None)


def test_announced_build(build_file):
    build_file.write_text(json.dumps({"version": "1.3.0", "build_id": BUILD_ID}))
    body = TestClient(app).get("/app-build").json()
    assert body["version"] == "1.3.0"
    assert body["manifest_url"].endswith(f"/builds/{BUILD_ID}/manifest.plist")


@pytest.mark.parametrize("content", ["", "{", '{"version": "1.3.0", "build_id": "../x"}'])
def test_broken_file_is_ignored(build_file, content):
    build_file.write_text(content)
    response = TestClient(app).get("/app-build")
    assert (response.status_code, response.json()) == (200, None)

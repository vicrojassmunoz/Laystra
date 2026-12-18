import pytest
from fastapi.testclient import TestClient

from app.main import app

KEY = "clave-de-prueba"


@pytest.fixture
def client(monkeypatch):
    monkeypatch.setenv("LAYSTRA_API_KEY", KEY)
    # Sin "with": no se ejecuta el lifespan y no se toca ninguna base de datos.
    # Las peticiones rechazadas no llegan a los routers.
    return TestClient(app)


def _all_routes():
    routes = [("get", "/docs"), ("get", "/redoc"), ("get", "/openapi.json")]
    for path, operations in app.openapi()["paths"].items():
        if path == "/health":
            continue
        concrete = path.replace("{day}", "1")
        while "{" in concrete:
            start, end = concrete.index("{"), concrete.index("}")
            concrete = concrete[:start] + "1" + concrete[end + 1 :]
        routes += [(method, concrete) for method in operations]
    return routes


@pytest.mark.parametrize("headers", [{}, {"X-API-Key": "otra"}], ids=["sin clave", "clave mala"])
def test_every_route_rejects_requests_without_the_key(client, headers):
    routes = _all_routes()
    assert ("delete", "/workouts/1") in routes

    for method, path in routes:
        response = client.request(method, path, headers=headers)
        assert response.status_code == 401, f"{method.upper()} {path}"


def test_correct_key_is_accepted(client):
    assert client.get("/openapi.json", headers={"X-API-Key": KEY}).status_code == 200


def test_health_stays_public(client):
    assert client.get("/health").status_code == 200


def test_cors_preflight_is_not_blocked(client):
    response = client.options(
        "/workouts",
        headers={"Origin": "http://localhost:8081", "Access-Control-Request-Method": "POST"},
    )
    assert response.status_code == 200

from fastapi.testclient import TestClient

from app.main import app


def test_cookie_authenticated_mutation_requires_origin():
    with TestClient(app) as client:
        response = client.post(
            "/api/v1/auth/logout",
            cookies={"rahgo_session": "opaque-test-session"},
        )
    assert response.status_code == 403
    assert response.json()["detail"] == "Origin header is required for browser session requests."


def test_cookie_authenticated_mutation_rejects_untrusted_origin():
    with TestClient(app) as client:
        response = client.post(
            "/api/v1/auth/logout",
            cookies={"rahgo_admin_session": "opaque-test-session"},
            headers={"Origin": "https://attacker.example"},
        )
    assert response.status_code == 403
    assert response.json()["detail"] == "Request origin is not allowed."


def test_non_cookie_mutation_without_origin_reaches_route_validation():
    with TestClient(app) as client:
        response = client.post("/api/v1/health")
    assert response.status_code == 405

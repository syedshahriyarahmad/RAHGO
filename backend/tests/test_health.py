from fastapi.testclient import TestClient

from app.main import app


def test_health_does_not_enable_ai_without_configuration(monkeypatch):
    monkeypatch.delenv("TINYFISH_API_KEY", raising=False)
    monkeypatch.delenv("DATABASE_URL", raising=False)
    monkeypatch.delenv("RAHGO_ADMIN_JWT_SECRET", raising=False)

    response = TestClient(app).get("/api/v1/health")

    assert response.status_code == 200
    body = response.json()
    assert body["application"] == "RAHGO API"
    assert body["status"] == "healthy"
    assert body["tinyfish_configured"] is False
    assert body["database_configured"] is False
    assert body["admin_auth_configured"] is False
    assert body["ai_execution_enabled"] is False

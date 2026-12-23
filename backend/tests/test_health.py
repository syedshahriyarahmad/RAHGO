from fastapi.testclient import TestClient

from app.main import app


def test_health_reports_missing_database_as_degraded(monkeypatch):
    monkeypatch.delenv("TINYFISH_API_KEY", raising=False)
    monkeypatch.delenv("DATABASE_URL", raising=False)
    monkeypatch.delenv("RAHGO_ADMIN_JWT_SECRET", raising=False)

    response = TestClient(app).get("/api/v1/health")

    assert response.status_code == 200
    body = response.json()
    assert body["application"] == "RAHGO API"
    assert body["status"] == "degraded"
    assert body["tinyfish_configured"] is False
    assert body["database_configured"] is False
    assert body["database_connected"] is False
    assert body["admin_auth_configured"] is False
    assert body["ai_execution_enabled"] is False
    assert "DATABASE_URL" in body["reason"]


def test_health_reports_configured_database_connection(monkeypatch):
    import app.main as main_module

    class FakeConnection:
        def __enter__(self):
            return self

        def __exit__(self, *_args):
            return False

        def execute(self, _statement):
            return 1

    class FakeEngine:
        def connect(self):
            return FakeConnection()

    monkeypatch.setenv("DATABASE_URL","postgresql+psycopg://test:test@localhost/rahgo")
    monkeypatch.setattr(main_module,"get_engine",lambda:FakeEngine())
    response = TestClient(app).get("/api/v1/health")
    body = response.json()
    assert response.status_code == 200
    assert body["status"] == "healthy"
    assert body["database_configured"] is True
    assert body["database_connected"] is True

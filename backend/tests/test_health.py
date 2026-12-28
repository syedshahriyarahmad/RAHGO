from cryptography.fernet import Fernet
from fastapi.testclient import TestClient

from app.main import app


def test_health_reports_missing_database_as_degraded(monkeypatch):
    monkeypatch.delenv("TINYFISH_API_KEY", raising=False)
    monkeypatch.delenv("OPENAI_API_KEY", raising=False)
    monkeypatch.setenv("RAHGO_AI_EXECUTION_ENABLED", "false")
    monkeypatch.delenv("DATABASE_URL", raising=False)
    monkeypatch.delenv("RAHGO_ADMIN_JWT_SECRET", raising=False)
    monkeypatch.delenv("RAHGO_RATE_LIMIT_SECRET", raising=False)
    monkeypatch.delenv("RAHGO_TOTP_ENCRYPTION_KEY", raising=False)
    for key in (
        "SMTP_HOST", "SMTP_FROM", "SMTP_USERNAME", "SMTP_PASSWORD", "S3_ENDPOINT_URL", "S3_ACCESS_KEY_ID",
        "S3_SECRET_ACCESS_KEY", "S3_DOCUMENTS_BUCKET", "CLAMD_HOST",
        "REDIS_URL", "MEILI_HOST", "MEILI_MASTER_KEY",
    ):
        monkeypatch.delenv(key, raising=False)

    response = TestClient(app).get("/api/v1/health")

    assert response.status_code == 200
    body = response.json()
    assert body["application"] == "RAHGO API"
    assert body["status"] == "degraded"
    assert body["tinyfish_configured"] is False
    assert body["database_configured"] is False
    assert body["database_connected"] is False
    assert body["schema_ready"] is False
    assert body["admin_auth_configured"] is False
    assert body["ai_execution_enabled"] is False
    assert body["openai_api_configured"] is False
    assert body["openai_assistant_enabled"] is False
    assert body["public_ai_assistant_enabled"] is False
    assert body["feature_readiness"] == {
        "email_delivery_configured": False,
        "document_storage_configured": False,
        "document_scanning_configured": False,
        "redis_broker_configured": False,
        "background_worker_connected": False,
        "background_scheduler_connected": False,
        "background_processing_configured": False,
        "document_uploads_enabled": False,
        "search_index_configured": False,
        "openai_api_configured": False,
        "openai_assistant_enabled": False,
        "public_ai_assistant_enabled": False,
    }
    assert "DATABASE_URL" in body["reason"]


def test_health_reports_ready_database_and_complete_schema(monkeypatch):
    import app.main as main_module

    class FakeInspector:
        def get_table_names(self):
            return list(main_module.Base.metadata.tables.keys())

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

    monkeypatch.setenv("DATABASE_URL", "postgresql+psycopg://test:test@localhost/rahgo")
    monkeypatch.setenv("RAHGO_ADMIN_JWT_SECRET", "x" * 40)
    monkeypatch.setenv("RAHGO_RATE_LIMIT_SECRET", "y" * 40)
    monkeypatch.setenv("RAHGO_TOTP_ENCRYPTION_KEY", Fernet.generate_key().decode())
    monkeypatch.setattr(main_module, "get_engine", lambda: FakeEngine())
    monkeypatch.setattr(main_module, "inspect", lambda _connection: FakeInspector())

    response = TestClient(app).get("/api/v1/health")
    body = response.json()

    assert response.status_code == 200
    assert body["status"] == "healthy"
    assert body["database_configured"] is True
    assert body["database_connected"] is True
    assert body["schema_ready"] is True
    assert body["missing_table_count"] == 0
    assert body["admin_security_configured"] is True
    assert body["admin_totp_encryption_key_valid"] is True


def test_health_reports_missing_application_tables_as_degraded(monkeypatch):
    import app.main as main_module

    class FakeInspector:
        def get_table_names(self):
            return ["users", "opportunities"]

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

    monkeypatch.setenv("DATABASE_URL", "postgresql+psycopg://test:test@localhost/rahgo")
    monkeypatch.setenv("RAHGO_ADMIN_JWT_SECRET", "x" * 40)
    monkeypatch.setenv("RAHGO_RATE_LIMIT_SECRET", "y" * 40)
    monkeypatch.setenv("RAHGO_TOTP_ENCRYPTION_KEY", "z" * 40)
    monkeypatch.setattr(main_module, "get_engine", lambda: FakeEngine())
    monkeypatch.setattr(main_module, "inspect", lambda _connection: FakeInspector())

    response = TestClient(app).get("/api/v1/health")
    body = response.json()

    assert response.status_code == 200
    assert body["status"] == "degraded"
    assert body["database_connected"] is True
    assert body["schema_ready"] is False
    assert body["missing_table_count"] > 0
    assert "schema is incomplete" in body["reason"]


def test_admin_bootstrap_header_is_allowed_by_cors():
    client = TestClient(app)
    response = client.options(
        "/api/v1/admin/auth/bootstrap",
        headers={
            "Origin": "https://rahgo.vercel.app",
            "Access-Control-Request-Method": "POST",
            "Access-Control-Request-Headers": "content-type,x-rahgo-bootstrap-token",
        },
    )
    assert response.status_code == 200
    assert "x-rahgo-bootstrap-token" in response.headers.get("access-control-allow-headers", "").lower()



def test_health_rejects_invalid_totp_encryption_key(monkeypatch):
    import app.main as main_module

    class FakeInspector:
        def get_table_names(self):
            return list(main_module.Base.metadata.tables.keys())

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

    monkeypatch.setenv("DATABASE_URL", "postgresql+psycopg://test:test@localhost/rahgo")
    monkeypatch.setenv("RAHGO_ADMIN_JWT_SECRET", "x" * 40)
    monkeypatch.setenv("RAHGO_RATE_LIMIT_SECRET", "y" * 40)
    monkeypatch.setenv("RAHGO_TOTP_ENCRYPTION_KEY", "not-a-valid-fernet-key")
    monkeypatch.setattr(main_module, "get_engine", lambda: FakeEngine())
    monkeypatch.setattr(main_module, "inspect", lambda _connection: FakeInspector())

    body = TestClient(app).get("/api/v1/health").json()

    assert body["database_connected"] is True
    assert body["schema_ready"] is True
    assert body["admin_security_configured"] is False
    assert body["admin_totp_encryption_key_valid"] is False
    assert "Fernet key" in body["reason"]


def test_openapi_schema_is_generated_and_includes_student_assistant():
    response = TestClient(app).get("/openapi.json")
    assert response.status_code == 200
    schema = response.json()
    assert schema["openapi"].startswith("3.")
    assert "/api/v1/ai/assistant" in schema["paths"]

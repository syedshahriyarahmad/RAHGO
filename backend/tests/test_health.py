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
    assert set(body) == {"application", "status"}
    assert "database_configured" not in body
    assert "feature_readiness" not in body
    assert "reason" not in body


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
    assert set(body) == {"application", "status"}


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
    assert set(body) == {"application", "status"}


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

    assert body == {"application": "RAHGO API", "status": "degraded"}


def test_openapi_schema_is_generated_and_includes_student_assistant():
    response = TestClient(app).get("/openapi.json")
    assert response.status_code == 200
    schema = response.json()
    assert schema["openapi"].startswith("3.")
    assert "/api/v1/ai/assistant" in schema["paths"]


def test_public_assistant_status_is_false_by_default(monkeypatch):
    monkeypatch.delenv("RAHGO_PUBLIC_AI_ENABLED", raising=False)
    monkeypatch.delenv("OPENAI_API_KEY", raising=False)
    monkeypatch.setenv("RAHGO_AI_EXECUTION_ENABLED", "false")

    response = TestClient(app).get("/api/v1/ai/public-assistant/status")

    assert response.status_code == 200
    assert response.json() == {"enabled": False}


def test_public_assistant_status_requires_both_admin_flags_and_server_key(monkeypatch):
    monkeypatch.setenv("RAHGO_PUBLIC_AI_ENABLED", "true")
    monkeypatch.setenv("RAHGO_AI_EXECUTION_ENABLED", "true")
    monkeypatch.setenv("OPENAI_API_KEY", "server-side-test-key")

    response = TestClient(app).get("/api/v1/ai/public-assistant/status")

    assert response.status_code == 200
    assert response.json() == {"enabled": True}


def test_public_assistant_status_never_exposes_key_or_execution_details(monkeypatch):
    monkeypatch.setenv("RAHGO_PUBLIC_AI_ENABLED", "true")
    monkeypatch.setenv("RAHGO_AI_EXECUTION_ENABLED", "true")
    monkeypatch.setenv("OPENAI_API_KEY", "must-not-be-returned")

    body = TestClient(app).get("/api/v1/ai/public-assistant/status").json()

    assert set(body) == {"enabled"}
    assert "must-not-be-returned" not in str(body)

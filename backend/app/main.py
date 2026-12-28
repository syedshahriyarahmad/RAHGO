"""FastAPI entry point for the RAHGO shared API."""
from __future__ import annotations

import os

import clamd
import redis
from celery import Celery

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from cryptography.fernet import Fernet
from sqlalchemy import inspect, text

from .api import router
from .auth_api import router as auth_router
from .ai_api import router as ai_router
from .user_api import router as user_router
from .organization_api import router as organization_router
from .admin_auth_api import router as admin_auth_router
from .admin_api import router as admin_router
from .engagement_api import router as engagement_router
from .document_api import router as document_router
from .device_api import router as device_router
from .platform_api import router as platform_router
from .database import get_engine
from .models import Base

app = FastAPI(
    title="RAHGO API",
    version="0.2.0",
    description="Shared API for RAHGO scholarships, admissions, universities, jobs and global opportunities.",
)

origins = [
    value.strip().rstrip("/")
    for value in os.getenv("RAHGO_CORS_ORIGINS", "https://rahgo.vercel.app,https://rahgo-syedshahriyarahmad.vercel.app").split(",")
    if value.strip()
]
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    # The bootstrap token is accepted only by the one-time first-admin endpoint.
    allow_headers=[
        "Authorization",
        "Content-Type",
        "X-Request-ID",
        "X-Rahgo-Bootstrap-Token",
    ],
)

@app.middleware("http")
async def add_security_response_headers(request: Request, call_next):
    """Add baseline browser security headers to every API response."""
    response = await call_next(request)
    response.headers.setdefault("Strict-Transport-Security", "max-age=63072000; includeSubDomains")
    response.headers.setdefault("X-Content-Type-Options", "nosniff")
    response.headers.setdefault("X-Frame-Options", "DENY")
    response.headers.setdefault("X-Permitted-Cross-Domain-Policies", "none")
    response.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
    response.headers.setdefault("Permissions-Policy", "camera=(), microphone=(), geolocation=()")
    return response

app.include_router(router)
app.include_router(auth_router)
app.include_router(ai_router)
app.include_router(user_router)
app.include_router(organization_router)
app.include_router(admin_auth_router)
app.include_router(admin_router)
app.include_router(engagement_router)
app.include_router(document_router)
app.include_router(device_router)
app.include_router(platform_router)


@app.get("/api/v1/health", tags=["health"])
def health() -> dict[str, object]:
    database_configured = bool(os.getenv("DATABASE_URL", "").strip())
    database_connected = False
    missing_tables = sorted(Base.metadata.tables.keys())
    connection_error = False

    if database_configured:
        try:
            with get_engine().connect() as connection:
                connection.execute(text("SELECT 1"))
                existing_tables = set(inspect(connection).get_table_names())
                missing_tables = sorted(set(Base.metadata.tables.keys()) - existing_tables)
                database_connected = True
        except Exception:
            connection_error = True

    schema_ready = database_connected and not missing_tables
    admin_jwt_secret_valid = len(os.getenv("RAHGO_ADMIN_JWT_SECRET", "").strip()) >= 32
    rate_limit_secret_valid = len(os.getenv("RAHGO_RATE_LIMIT_SECRET", "").strip()) >= 32
    try:
        Fernet(os.getenv("RAHGO_TOTP_ENCRYPTION_KEY", "").strip().encode())
        totp_encryption_key_valid = True
    except (TypeError, ValueError):
        totp_encryption_key_valid = False
    admin_security_configured = (
        admin_jwt_secret_valid and rate_limit_secret_valid and totp_encryption_key_valid
    )
    bootstrap_configured = len(os.getenv("RAHGO_ADMIN_BOOTSTRAP_TOKEN", "").strip()) >= 32

    email_delivery_configured = bool(
        os.getenv("SMTP_HOST", "").strip()
        and os.getenv("SMTP_FROM", "").strip()
        and os.getenv("SMTP_USERNAME", "").strip()
        and os.getenv("SMTP_PASSWORD", "")
        and os.getenv("RAHGO_PUBLIC_APP_URL", "").strip().startswith("https://")
    )
    document_storage_configured = all(
        os.getenv(name, "").strip()
        for name in ("S3_ENDPOINT_URL", "S3_ACCESS_KEY_ID", "S3_SECRET_ACCESS_KEY", "S3_DOCUMENTS_BUCKET")
    )
    # Readiness means the dependency answers a live probe, not merely that an
    # environment variable exists. These checks fail closed and use short timeouts.
    clamd_host = os.getenv("CLAMD_HOST", "").strip()
    document_scanning_configured = False
    if clamd_host:
        try:
            scanner = clamd.ClamdNetworkSocket(
                host=clamd_host,
                port=int(os.getenv("CLAMD_PORT", "3310")),
                timeout=2,
            )
            document_scanning_configured = scanner.ping() == "PONG"
        except Exception:
            document_scanning_configured = False

    redis_url = os.getenv("REDIS_URL", "").strip()
    redis_broker_configured = False
    if redis_url:
        try:
            broker = redis.Redis.from_url(
                redis_url, socket_connect_timeout=1.5, socket_timeout=1.5,
                health_check_interval=0,
            )
            redis_broker_configured = bool(broker.ping())
            broker.close()
        except Exception:
            redis_broker_configured = False

    background_worker_connected = False
    if redis_broker_configured:
        try:
            worker_app = Celery("rahgo-health-probe", broker=redis_url)
            worker_app.conf.broker_connection_timeout = 1.5
            worker_app.conf.broker_connection_retry_on_startup = False
            worker_replies = worker_app.control.inspect(timeout=1.5).ping() or {}
            background_worker_connected = bool(worker_replies)
        except Exception:
            background_worker_connected = False

    background_processing_configured = (
        redis_broker_configured and background_worker_connected
    )
    document_uploads_enabled = (
        os.getenv("RAHGO_DOCUMENT_UPLOADS_ENABLED", "false").lower() == "true"
        and document_storage_configured
        and document_scanning_configured
        and background_processing_configured
    )
    search_index_configured = bool(
        os.getenv("MEILI_HOST", "").strip() and os.getenv("MEILI_MASTER_KEY", "").strip()
    )
    openai_api_configured = bool(os.getenv("OPENAI_API_KEY", "").strip())
    openai_assistant_enabled = (
        openai_api_configured and os.getenv("RAHGO_AI_EXECUTION_ENABLED", "false").lower() == "true"
    )
    public_ai_assistant_enabled = (
        openai_assistant_enabled
        and os.getenv("RAHGO_PUBLIC_AI_ENABLED", "false").lower() == "true"
    )

    if not database_configured:
        reason = "DATABASE_URL is not configured."
    elif connection_error:
        reason = "PostgreSQL could not be reached. Check the server-only DATABASE_URL and database availability."
    elif missing_tables:
        reason = f"Database is connected, but the application schema is incomplete ({len(missing_tables)} tables missing). Run the reviewed Alembic migrations."
    elif not admin_security_configured:
        reason = "Database and schema are ready, but an administrator security secret is missing, too short, or the TOTP encryption key is not a valid Fernet key."
    else:
        reason = "Database connection, application schema, and administrator security configuration are ready."

    return {
        "application": "RAHGO API",
        "status": "healthy" if schema_ready and admin_security_configured else "degraded",
        "database_configured": database_configured,
        "database_connected": database_connected,
        "schema_ready": schema_ready,
        "missing_table_count": len(missing_tables),
        "missing_tables": missing_tables[:20],
        "admin_security_configured": admin_security_configured,
        "admin_auth_configured": admin_security_configured,
        "admin_totp_encryption_key_valid": totp_encryption_key_valid,
        "admin_bootstrap_configured": bootstrap_configured,
        "feature_readiness": {
            "email_delivery_configured": email_delivery_configured,
            "document_storage_configured": document_storage_configured,
            "document_scanning_configured": document_scanning_configured,
            "redis_broker_configured": redis_broker_configured,
            "background_worker_connected": background_worker_connected,
            "background_processing_configured": background_processing_configured,
            "document_uploads_enabled": document_uploads_enabled,
            "search_index_configured": search_index_configured,
            "openai_api_configured": openai_api_configured,
            "openai_assistant_enabled": openai_assistant_enabled,
            "public_ai_assistant_enabled": public_ai_assistant_enabled,
        },
        "openai_api_configured": openai_api_configured,
        "openai_assistant_enabled": openai_assistant_enabled,
        "public_ai_assistant_enabled": public_ai_assistant_enabled,
        "tinyfish_configured": bool(os.getenv("TINYFISH_API_KEY")),
        "ai_execution_enabled": os.getenv("RAHGO_AI_EXECUTION_ENABLED", "false").lower() == "true",
        "public_opportunities_api": True,
        "reason": reason,
    }

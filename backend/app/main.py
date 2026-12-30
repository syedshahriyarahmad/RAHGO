"""FastAPI entry point for the RAHGO shared API."""
from __future__ import annotations

import os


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
async def enforce_browser_request_origin(request: Request, call_next):
    """Reject cross-origin state changes before route handlers run.

    Native clients without cookies may use bearer authentication without an
    Origin header. Browser cookie-authenticated mutations must carry an
    explicitly allowed Origin; CORS alone is not a CSRF defence.
    """
    if request.method.upper() not in {"GET", "HEAD", "OPTIONS", "TRACE"}:
        origin = request.headers.get("origin")
        allowed = {
            value.strip().rstrip("/")
            for value in os.getenv(
                "RAHGO_CORS_ORIGINS",
                "https://rahgo.vercel.app,https://rahgo-syedshahriyarahmad.vercel.app",
            ).split(",")
            if value.strip()
        }
        public_url = os.getenv("RAHGO_PUBLIC_APP_URL", "").strip().rstrip("/")
        if public_url:
            allowed.add(public_url)
        has_browser_session = bool(
            request.cookies.get("rahgo_session")
            or request.cookies.get("rahgo_admin_session")
        )
        if origin and origin.rstrip("/") not in allowed:
            from fastapi.responses import JSONResponse
            return JSONResponse({"detail": "Request origin is not allowed."}, status_code=403)
        if not origin and has_browser_session:
            from fastapi.responses import JSONResponse
            return JSONResponse({"detail": "Origin header is required for browser session requests."}, status_code=403)
    return await call_next(request)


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
def health() -> dict[str, str]:
    """Return a deliberately minimal public liveness/readiness status."""
    database_configured = bool(os.getenv("DATABASE_URL", "").strip())
    database_connected = False
    schema_ready = False

    if database_configured:
        try:
            with get_engine().connect() as connection:
                connection.execute(text("SELECT 1"))
                existing_tables = set(inspect(connection).get_table_names())
                schema_ready = set(Base.metadata.tables.keys()).issubset(existing_tables)
                database_connected = True
        except Exception:
            database_connected = False
            schema_ready = False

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
    ready = database_connected and schema_ready and admin_security_configured
    return {
        "application": "RAHGO API",
        "status": "healthy" if ready else "degraded",
    }

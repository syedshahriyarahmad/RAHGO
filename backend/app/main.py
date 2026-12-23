"""FastAPI entry point for the RAHGO shared API."""
from __future__ import annotations
import os
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text
from .api import router
from .auth_api import router as auth_router
from .user_api import router as user_router
from .organization_api import router as organization_router
from .admin_auth_api import router as admin_auth_router
from .admin_api import router as admin_router
from .engagement_api import router as engagement_router
from .document_api import router as document_router
from .device_api import router as device_router
from .platform_api import router as platform_router
from .database import get_engine

app = FastAPI(title="RAHGO API", version="0.2.0", description="Shared API for RAHGO scholarships, admissions, universities, jobs and global opportunities.")
origins = [v.strip() for v in os.getenv("RAHGO_CORS_ORIGINS", "https://rahgo.vercel.app").split(",") if v.strip()]
app.add_middleware(CORSMiddleware, allow_origins=origins, allow_credentials=True, allow_methods=["GET","POST","PUT","PATCH","DELETE","OPTIONS"], allow_headers=["Authorization","Content-Type","X-Request-ID"])
app.include_router(router)
app.include_router(auth_router)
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
    configured = bool(os.getenv("DATABASE_URL"))
    connected = False
    if configured:
        try:
            with get_engine().connect() as connection:
                connection.execute(text("SELECT 1"))
            connected = True
        except Exception:
            connected = False
    return {
        "application":"RAHGO API",
        "status":"healthy" if configured and connected else "degraded",
        "database_configured":configured,
        "database_connected":connected,
        "tinyfish_configured":bool(os.getenv("TINYFISH_API_KEY")),
        "admin_auth_configured":bool(os.getenv("RAHGO_ADMIN_JWT_SECRET")),
        "ai_execution_enabled":False,
        "public_opportunities_api":True,
        "reason":("Database connection is ready." if connected else "DATABASE_URL is missing or PostgreSQL is unreachable. Public data and account operations are unavailable until the database is connected.")
    }

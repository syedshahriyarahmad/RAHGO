"""FastAPI entry point for the RAHGO API foundation.

The production AI/admin endpoints are intentionally not exposed until
PostgreSQL persistence and admin authentication are implemented.
"""
import os

from fastapi import FastAPI

app = FastAPI(
    title="RAHGO API",
    version="0.1.0",
    description="Backend foundation for the RAHGO opportunity platform.",
)


@app.get("/api/v1/health", tags=["health"])
async def health() -> dict[str, object]:
    return {
        "application": "RAHGO API",
        "status": "healthy",
        "tinyfish_configured": bool(os.getenv("TINYFISH_API_KEY")),
        "database_configured": bool(os.getenv("DATABASE_URL")),
        "admin_auth_configured": bool(os.getenv("RAHGO_ADMIN_JWT_SECRET")),
        "ai_execution_enabled": False,
        "reason": "AI execution remains locked until admin RBAC, PostgreSQL run logs and worker controls are deployed.",
    }

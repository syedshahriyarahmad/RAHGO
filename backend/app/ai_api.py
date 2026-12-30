"""Authenticated student AI assistant endpoint."""
from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from .auth_api import get_current_user
from .database import get_db
from .models import User
from .services.auth import AuthError, _check_rate_limit, _record_attempt
from .integrations.openai_assistant import (
    OpenAINotConfigured,
    OpenAIRequestError,
    generate_assistant_reply,
    openai_enabled,
)

router = APIRouter(prefix="/api/v1/ai", tags=["AI assistant"])


class AssistantRequest(BaseModel):
    message: str = Field(min_length=1, max_length=4000)


@router.post("/assistant")
async def student_assistant(
    payload: AssistantRequest,
    request: Request,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if not openai_enabled():
        raise HTTPException(
            status_code=503,
            detail="The RAHGO AI assistant is not enabled. Contact the administrator.",
        )
    try:
        ip_hash, subject_hash = _check_rate_limit(
            db, "ai_assistant", request.client.host if request.client else "unknown", user.email
        )
    except AuthError as error:
        raise HTTPException(status_code=error.status_code, detail=str(error)) from error

    try:
        answer = await generate_assistant_reply(payload.message)
    except OpenAINotConfigured as error:
        raise HTTPException(status_code=503, detail=str(error)) from error
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error
    except OpenAIRequestError as error:
        _record_attempt(db, "ai_assistant", ip_hash, subject_hash, False)
        db.commit()
        raise HTTPException(status_code=502, detail=str(error)) from error

    _record_attempt(db, "ai_assistant", ip_hash, subject_hash, True)
    db.commit()
    return {"answer": answer, "stored_by_rahgo": False}


@router.get("/public-assistant/status")
def public_assistant_status():
    """Expose only whether public chat is usable; never expose credential state."""
    import os
    enabled = (
        os.getenv("RAHGO_PUBLIC_AI_ENABLED", "false").lower() == "true"
        and openai_enabled()
    )
    return {"enabled": enabled}


@router.post("/public-assistant")
async def public_assistant(payload: AssistantRequest, request: Request, db: Session = Depends(get_db)):
    """Public help chat; disabled by default and rate-limited by client IP."""
    import os
    if os.getenv("RAHGO_PUBLIC_AI_ENABLED", "false").lower() != "true" or not openai_enabled():
        raise HTTPException(status_code=503, detail="The public RAHGO assistant is not enabled yet.")
    try:
        ip_hash, subject_hash = _check_rate_limit(
            db, "public_ai_assistant", request.client.host if request.client else "unknown", None
        )
    except AuthError as error:
        raise HTTPException(status_code=error.status_code, detail=str(error)) from error
    try:
        answer = await generate_assistant_reply(payload.message)
    except OpenAINotConfigured as error:
        raise HTTPException(status_code=503, detail=str(error)) from error
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error
    except OpenAIRequestError as error:
        _record_attempt(db, "public_ai_assistant", ip_hash, subject_hash, False)
        db.commit()
        raise HTTPException(status_code=502, detail=str(error)) from error
    _record_attempt(db, "public_ai_assistant", ip_hash, subject_hash, True)
    db.commit()
    return {"answer": answer, "stored_by_rahgo": False}

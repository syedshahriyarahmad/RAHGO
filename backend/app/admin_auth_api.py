"""Separate administrator authentication and MFA APIs."""
from __future__ import annotations

import hashlib
import hmac
import os
import secrets
from datetime import datetime, timedelta, timezone
from typing import Annotated
from uuid import UUID

import pyotp
from argon2 import PasswordHasher, Type
from argon2.exceptions import InvalidHashError, VerificationError, VerifyMismatchError
from cryptography.fernet import Fernet, InvalidToken
from fastapi import APIRouter, Cookie, Depends, HTTPException, Request, Response
from pydantic import BaseModel, Field
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from .database import get_db
from .models import (
    AdminAuthAttempt, AdminMfaChallenge, AdminPermission, AdminRolePermission,
    AdminSession, AdminUser, AdminUserRole, AuditLog, User,
)

router = APIRouter(prefix="/api/v1/admin/auth", tags=["admin-auth"])
ADMIN_COOKIE = "rahgo_admin_session"
SESSION_LIFETIME = timedelta(hours=8)
MFA_CHALLENGE_LIFETIME = timedelta(minutes=10)
RATE_WINDOW = timedelta(minutes=15)
RATE_LIMIT = 5
HASHER = PasswordHasher(type=Type.ID)
DUMMY_HASH = HASHER.hash("RahgoAdminDummyTimingPassword2026")


class AdminLoginRequest(BaseModel):
    email: str
    password: str = Field(min_length=1, max_length=128)
    totp_code: str | None = Field(default=None, min_length=6, max_length=8)


class MfaConfirmRequest(BaseModel):
    code: str = Field(min_length=6, max_length=8)


def _now() -> datetime:
    return datetime.now(timezone.utc)


def _token_hash(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def _as_utc(value: datetime) -> datetime:
    if value.tzinfo is None:
        return value.replace(tzinfo=timezone.utc)
    return value.astimezone(timezone.utc)


def _rate_secret() -> str:
    value = os.getenv("RAHGO_RATE_LIMIT_SECRET", "")
    if len(value) < 32:
        raise HTTPException(status_code=503, detail="Administrator rate-limit security is not configured.")
    return value


def _digest(value: str) -> str:
    return hmac.new(_rate_secret().encode(), value.encode(), hashlib.sha256).hexdigest()


def _check_rate(db: Session, ip: str, email: str) -> tuple[str, str]:
    ip_hash, email_hash = _digest(ip or "unknown"), _digest(email.strip().lower())
    cutoff = _now() - RATE_WINDOW
    count = db.scalar(select(func.count()).select_from(AdminAuthAttempt).where(
        AdminAuthAttempt.ip_hash == ip_hash, AdminAuthAttempt.created_at >= cutoff,
    )) or 0
    email_count = db.scalar(select(func.count()).select_from(AdminAuthAttempt).where(
        AdminAuthAttempt.email_hash == email_hash, AdminAuthAttempt.created_at >= cutoff,
    )) or 0
    if count >= RATE_LIMIT or email_count >= RATE_LIMIT:
        raise HTTPException(status_code=429, detail="Too many administrator login attempts. Try again later.")
    return ip_hash, email_hash


def _fernet() -> Fernet:
    key = os.getenv("RAHGO_TOTP_ENCRYPTION_KEY", "").strip()
    if not key:
        raise HTTPException(status_code=503, detail="Administrator MFA encryption is not configured.")
    try:
        return Fernet(key.encode())
    except Exception as exc:
        raise HTTPException(status_code=503, detail="Administrator MFA encryption key is invalid.") from exc


def _check_origin(request: Request) -> None:
    origin = request.headers.get("origin")
    if not origin:
        return
    allowed = {v.strip().rstrip("/") for v in os.getenv("RAHGO_CORS_ORIGINS", "https://rahgo.vercel.app").split(",") if v.strip()}
    if origin.rstrip("/") not in allowed:
        raise HTTPException(status_code=403, detail="Request origin is not allowed.")


def _set_cookie(response: Response, token: str) -> None:
    response.set_cookie(
        ADMIN_COOKIE, token, max_age=int(SESSION_LIFETIME.total_seconds()),
        httponly=True, secure=os.getenv("RAHGO_COOKIE_SECURE", "true").lower() != "false",
        samesite="strict", path="/",
    )


def current_admin(
    rahgo_admin_session: Annotated[str | None, Cookie()] = None,
    db: Session = Depends(get_db),
) -> AdminUser:
    if not rahgo_admin_session:
        raise HTTPException(status_code=401, detail="Administrator authentication required.")
    session = db.scalar(select(AdminSession).where(
        AdminSession.token_hash == _token_hash(rahgo_admin_session),
        AdminSession.revoked_at.is_(None),
    ))
    if session is None or _as_utc(session.expires_at) <= _now():
        raise HTTPException(status_code=401, detail="Administrator session is invalid or expired.")
    admin = db.get(AdminUser, session.admin_user_id)
    if admin is None or admin.status != "active":
        raise HTTPException(status_code=403, detail="Administrator account is not active.")
    return admin


def require_permission(permission_key: str, *, require_mfa: bool = True):
    def dependency(
        admin: AdminUser = Depends(current_admin),
        db: Session = Depends(get_db),
    ) -> AdminUser:
        if require_mfa and not admin.mfa_enabled:
            raise HTTPException(status_code=403, detail="Enable administrator MFA before using this control.")
        permission = db.scalar(
            select(AdminPermission.id)
            .join(AdminRolePermission, AdminRolePermission.permission_id == AdminPermission.id)
            .join(AdminUserRole, AdminUserRole.role_id == AdminRolePermission.role_id)
            .where(AdminUserRole.admin_user_id == admin.id, AdminPermission.permission_key == permission_key)
        )
        if permission is None:
            raise HTTPException(status_code=403, detail="Administrator permission denied.")
        return admin
    return dependency


@router.post("/login")
def login(payload: AdminLoginRequest, request: Request, response: Response, db: Session = Depends(get_db)):
    _check_origin(request)
    email = payload.email.strip().lower()
    ip = request.client.host if request.client else "unknown"
    ip_hash, email_hash = _check_rate(db, ip, email)
    user = db.scalar(select(User).where(User.email == email))
    admin = db.scalar(select(AdminUser).where(AdminUser.user_id == user.id)) if user else None
    candidate_hash = user.password_hash if user else DUMMY_HASH
    valid = False
    try:
        valid = HASHER.verify(candidate_hash, payload.password)
    except (VerifyMismatchError, VerificationError, InvalidHashError):
        valid = False

    if not valid or user is None or admin is None or admin.status != "active" or user.account_status != "active":
        db.add(AdminAuthAttempt(ip_hash=ip_hash, email_hash=email_hash, succeeded=False))
        db.commit()
        raise HTTPException(status_code=401, detail="Administrator email or password is incorrect.")

    if admin.mfa_enabled:
        if not payload.totp_code or not admin.totp_secret_ciphertext:
            db.add(AdminAuthAttempt(ip_hash=ip_hash, email_hash=email_hash, succeeded=False))
            db.commit()
            raise HTTPException(status_code=401, detail="Administrator MFA code is required.")
        try:
            secret = _fernet().decrypt(admin.totp_secret_ciphertext.encode()).decode()
        except (InvalidToken, HTTPException):
            raise HTTPException(status_code=503, detail="Administrator MFA secret cannot be decrypted.")
        if not pyotp.TOTP(secret).verify(payload.totp_code, valid_window=1):
            db.add(AdminAuthAttempt(ip_hash=ip_hash, email_hash=email_hash, succeeded=False))
            db.commit()
            raise HTTPException(status_code=401, detail="Administrator MFA code is invalid.")

    if HASHER.check_needs_rehash(user.password_hash):
        user.password_hash = HASHER.hash(payload.password)
    token = secrets.token_urlsafe(48)
    db.add(AdminSession(
        admin_user_id=admin.id, token_hash=_token_hash(token),
        expires_at=_now() + SESSION_LIFETIME,
        ip_address=ip[:45], user_agent=request.headers.get("user-agent", "")[:500],
    ))
    db.add(AdminAuthAttempt(ip_hash=ip_hash, email_hash=email_hash, succeeded=True))
    db.add(AuditLog(
        actor_type="admin", actor_id=user.id, action="admin.login",
        resource_type="admin_user", resource_id=admin.id,
        ip_address=ip[:45], metadata_json={"mfa": admin.mfa_enabled},
    ))
    db.commit()
    _set_cookie(response, token)
    return {"admin": {"id": str(admin.id), "user_id": str(user.id), "name": user.full_name, "email": user.email, "mfa_enabled": admin.mfa_enabled}}


@router.post("/logout")
def logout(
    request: Request, response: Response,
    rahgo_admin_session: Annotated[str | None, Cookie()] = None,
    db: Session = Depends(get_db),
):
    _check_origin(request)
    if rahgo_admin_session:
        session = db.scalar(select(AdminSession).where(
            AdminSession.token_hash == _token_hash(rahgo_admin_session),
            AdminSession.revoked_at.is_(None),
        ))
        if session:
            session.revoked_at = _now()
            db.commit()
    response.delete_cookie(ADMIN_COOKIE, path="/", httponly=True, secure=True, samesite="strict")
    return {"message": "Administrator session closed."}


@router.get("/me")
def me(admin: AdminUser = Depends(current_admin), db: Session = Depends(get_db)):
    user = db.get(User, admin.user_id)
    role_rows = db.execute(
        select(AdminUserRole, __import__("app.models", fromlist=["AdminRole"]).AdminRole)
        .join(__import__("app.models", fromlist=["AdminRole"]).AdminRole,
              AdminUserRole.role_id == __import__("app.models", fromlist=["AdminRole"]).AdminRole.id)
        .where(AdminUserRole.admin_user_id == admin.id)
    ).all()
    return {
        "id": str(admin.id),
        "name": user.full_name if user else "",
        "email": user.email if user else "",
        "mfa_enabled": admin.mfa_enabled,
        "roles": [role.name for _, role in role_rows],
    }


@router.post("/mfa/enroll")
def enroll_mfa(admin: AdminUser = Depends(current_admin), db: Session = Depends(get_db)):
    if admin.mfa_enabled:
        raise HTTPException(status_code=409, detail="Administrator MFA is already enabled.")
    user = db.get(User, admin.user_id)
    secret = pyotp.random_base32()
    encrypted = _fernet().encrypt(secret.encode()).decode()
    challenge = AdminMfaChallenge(
        admin_user_id=admin.id,
        secret_ciphertext=encrypted,
        expires_at=_now() + MFA_CHALLENGE_LIFETIME,
    )
    db.add(challenge)
    db.commit()
    uri = pyotp.TOTP(secret).provisioning_uri(name=user.email if user else str(admin.id), issuer_name="RAHGO Admin")
    return {"secret": secret, "otpauth_uri": uri, "expires_in_seconds": int(MFA_CHALLENGE_LIFETIME.total_seconds())}


@router.post("/mfa/confirm")
def confirm_mfa(payload: MfaConfirmRequest, admin: AdminUser = Depends(current_admin), db: Session = Depends(get_db)):
    challenge = db.scalar(
        select(AdminMfaChallenge)
        .where(
            AdminMfaChallenge.admin_user_id == admin.id,
            AdminMfaChallenge.confirmed_at.is_(None),
            AdminMfaChallenge.expires_at > _now(),
        )
        .order_by(AdminMfaChallenge.created_at.desc())
    )
    if challenge is None:
        raise HTTPException(status_code=404, detail="MFA enrollment challenge not found or expired.")
    try:
        secret = _fernet().decrypt(challenge.secret_ciphertext.encode()).decode()
    except InvalidToken as exc:
        raise HTTPException(status_code=503, detail="MFA enrollment cannot be decrypted.") from exc
    if not pyotp.TOTP(secret).verify(payload.code, valid_window=1):
        raise HTTPException(status_code=400, detail="Authenticator code is invalid.")
    challenge.confirmed_at = _now()
    admin.totp_secret_ciphertext = challenge.secret_ciphertext
    admin.mfa_enabled = True
    db.add(AuditLog(
        actor_type="admin", actor_id=admin.user_id, action="admin.mfa_enable",
        resource_type="admin_user", resource_id=admin.id,
        metadata_json={"enabled": True},
    ))
    db.commit()
    return {"mfa_enabled": True, "message": "MFA is enabled. Future administrator logins require an authenticator code."}

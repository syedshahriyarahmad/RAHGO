"""Versioned RAHGO user authentication routes.

Admin authentication is separate. Browser sessions are HttpOnly cookies;
raw session tokens are never written to the database or logs.
"""
from __future__ import annotations

import ipaddress
import os
from typing import Annotated

from fastapi import APIRouter, Cookie, Depends, Header, HTTPException, Request, Response, status
from sqlalchemy.orm import Session

from .auth_schemas import (
    LoginRequest, PasswordResetConfirmRequest, PasswordResetRequest,
    RegisterRequest, ResendVerificationRequest, UserSummary, VerifyEmailRequest,
)
from .cookie_settings import cookie_security_settings
from .database import get_db
from .models import User
from .services.auth import (
    AuthError, SESSION_COOKIE, SESSION_TTL, current_user_from_session,
    login_user, logout_user, register_user, request_password_reset,
    reset_password, resend_verification_email, verify_email,
)

router = APIRouter(prefix="/api/v1/auth", tags=["authentication"])


def _client_ip(request: Request) -> str:
    # Vercel overwrites x-forwarded-for at its trusted edge. Use it only in
    # the Vercel runtime; never trust caller-supplied forwarding headers locally.
    if os.getenv("VERCEL") == "1":
        # Vercel overwrites x-real-ip with the visitor IP. Do not trust a
        # caller-supplied left-most x-forwarded-for value for rate limiting.
        candidate = request.headers.get("x-real-ip", "").strip()
        if candidate:
            try:
                return str(ipaddress.ip_address(candidate))
            except ValueError:
                pass
    return request.client.host if request.client else "unknown"


def _check_browser_origin(request: Request) -> None:
    origin = request.headers.get("origin")
    if not origin:
        return
    allowed = {
        value.strip().rstrip("/")
        for value in os.getenv("RAHGO_CORS_ORIGINS", "https://rahgo.vercel.app,https://rahgo-syedshahriyarahmad.vercel.app").split(",")
        if value.strip()
    }
    if origin.rstrip("/") not in allowed:
        raise HTTPException(status_code=403, detail="Request origin is not allowed.")


def _raise_auth_error(error: AuthError) -> None:
    raise HTTPException(status_code=error.status_code, detail=str(error)) from error


def _set_session_cookie(response: Response, token: str) -> None:
    secure, same_site = cookie_security_settings()
    response.set_cookie(
        key=SESSION_COOKIE,
        value=token,
        max_age=int(SESSION_TTL.total_seconds()),
        httponly=True,
        secure=secure,
        samesite=same_site,
        path="/",
    )


def _user_summary(user: User) -> UserSummary:
    return UserSummary(
        id=str(user.id),
        full_name=user.full_name,
        email=user.email,
        country_code=user.country_code,
        preferred_language=user.preferred_language,
    )


def get_current_user(
    rahgo_session: Annotated[str | None, Cookie()] = None,
    authorization: Annotated[str | None, Header()] = None,
    db: Session = Depends(get_db),
) -> User:
    # Browser clients use HttpOnly cookies. Native clients use an opaque
    # bearer session token stored in the OS secure credential store.
    token = rahgo_session
    if authorization:
        scheme, _, credential = authorization.partition(" ")
        if scheme.lower() != "bearer" or not credential.strip():
            raise HTTPException(status_code=401, detail="Invalid authorization header.")
        token = credential.strip()
    user = current_user_from_session(db, token)
    if user is None:
        raise HTTPException(status_code=401, detail="Authentication required.")
    return user


@router.post("/register", status_code=status.HTTP_202_ACCEPTED)
def register(payload: RegisterRequest, request: Request, db: Session = Depends(get_db)):
    _check_browser_origin(request)
    try:
        register_user(
            db,
            full_name=payload.full_name,
            email=str(payload.email),
            password=payload.password.get_secret_value(),
            password_confirmation=payload.password_confirmation.get_secret_value(),
            terms_accepted=payload.terms_accepted,
            privacy_accepted=payload.privacy_accepted,
            ip_address=_client_ip(request),
            country_code=payload.country_code,
            preferred_language=payload.preferred_language,
        )
    except AuthError as error:
        _raise_auth_error(error)
    return {"message": "If the address can be registered, a verification code has been sent by email."}




@router.post("/resend-verification", status_code=status.HTTP_202_ACCEPTED)
def resend_verification(payload: ResendVerificationRequest, request: Request, db: Session = Depends(get_db)):
    _check_browser_origin(request)
    try:
        resend_verification_email(db, email=str(payload.email), ip_address=_client_ip(request))
    except AuthError as error:
        _raise_auth_error(error)
    return {"message": "If the account is eligible, a new verification code has been sent by email."}


@router.post("/verify-email")
def verify(payload: VerifyEmailRequest, request: Request, db: Session = Depends(get_db)):
    _check_browser_origin(request)
    try:
        verify_email(
            db,
            email=str(payload.email),
            code=payload.code,
            ip_address=_client_ip(request),
        )
    except AuthError as error:
        _raise_auth_error(error)
    return {"message": "Email address verified. You can now sign in."}


@router.post("/login")
def login(payload: LoginRequest, request: Request, response: Response, db: Session = Depends(get_db)):
    _check_browser_origin(request)
    try:
        user, token = login_user(
            db,
            email=str(payload.email),
            password=payload.password.get_secret_value(),
            ip_address=_client_ip(request),
        )
    except AuthError as error:
        _raise_auth_error(error)
    _set_session_cookie(response, token)
    return {"user": _user_summary(user)}


@router.post("/logout")
def logout(
    request: Request,
    response: Response,
    rahgo_session: Annotated[str | None, Cookie()] = None,
    db: Session = Depends(get_db),
):
    _check_browser_origin(request)
    logout_user(db, rahgo_session)
    response.delete_cookie(
        key=SESSION_COOKIE,
        path="/",
        secure=cookie_security_settings()[0],
        httponly=True,
        samesite=cookie_security_settings()[1],
    )
    return {"message": "Signed out."}




@router.post("/mobile/login")
def mobile_login(payload: LoginRequest, request: Request, db: Session = Depends(get_db)):
    """Native-app sign-in. The opaque token is stored hashed server-side."""
    try:
        user, token = login_user(
            db,
            email=str(payload.email),
            password=payload.password.get_secret_value(),
            ip_address=_client_ip(request),
        )
    except AuthError as error:
        _raise_auth_error(error)
    return {
        "access_token": token,
        "token_type": "Bearer",
        "expires_in": int(SESSION_TTL.total_seconds()),
        "user": _user_summary(user),
    }


@router.post("/mobile/logout")
def mobile_logout(
    request: Request,
    authorization: Annotated[str | None, Header()] = None,
    db: Session = Depends(get_db),
):
    token = None
    if authorization:
        scheme, _, credential = authorization.partition(" ")
        if scheme.lower() != "bearer" or not credential.strip():
            raise HTTPException(status_code=401, detail="Invalid authorization header.")
        token = credential.strip()
    if token:
        logout_user(db, token)
    return {"message": "Mobile session closed."}


@router.get("/me", response_model=UserSummary)
def me(user: User = Depends(get_current_user)):
    return _user_summary(user)


@router.post("/forgot-password", status_code=status.HTTP_202_ACCEPTED)
def forgot_password(payload: PasswordResetRequest, request: Request, db: Session = Depends(get_db)):
    _check_browser_origin(request)
    try:
        request_password_reset(db, email=str(payload.email), ip_address=_client_ip(request))
    except AuthError as error:
        _raise_auth_error(error)
    return {"message": "If an active account exists for that address, a password reset email has been sent."}


@router.post("/reset-password")
def reset(payload: PasswordResetConfirmRequest, request: Request, db: Session = Depends(get_db)):
    _check_browser_origin(request)
    try:
        reset_password(
            db,
            token=payload.token,
            new_password=payload.new_password.get_secret_value(),
            confirmation=payload.password_confirmation.get_secret_value(),
        )
    except AuthError as error:
        _raise_auth_error(error)
    return {"message": "Password updated. Sign in again with your new password."}

"""Secure public account operations for RAHGO.

Passwords use Argon2id. Sessions and password-reset links are random bearer
secrets stored only as SHA-256 hashes. Email verification uses short-lived,
six-digit OTP codes stored as keyed hashes. Account creation remains pending
until the email address is verified.
"""
from __future__ import annotations

import hashlib
import hmac
import os
import secrets
import smtplib
import uuid
from datetime import datetime, timedelta, timezone
from email.message import EmailMessage
from urllib.parse import quote
from uuid import UUID

from argon2 import PasswordHasher, Type
from argon2.exceptions import InvalidHashError, VerificationError, VerifyMismatchError
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models import (
    AuthAttempt,
    EmailVerificationToken,
    PasswordResetToken,
    User,
    UserSession,
)

PASSWORD_HASHER = PasswordHasher(type=Type.ID)
DUMMY_PASSWORD_HASH = PASSWORD_HASHER.hash("RahgoDummyHashForTimingOnly2026")
SESSION_COOKIE = "rahgo_session"
SESSION_TTL = timedelta(days=14)
VERIFY_TTL = timedelta(minutes=10)
RESET_TTL = timedelta(minutes=30)
RATE_WINDOW = timedelta(minutes=15)
RATE_LIMIT = 5


class AuthError(RuntimeError):
    def __init__(self, message: str, status_code: int = 400):
        super().__init__(message)
        self.status_code = status_code


def now_utc() -> datetime:
    return datetime.now(timezone.utc)


def _as_utc(value: datetime) -> datetime:
    """Normalize DB datetimes; SQLite may strip timezone info in tests."""
    if value.tzinfo is None:
        return value.replace(tzinfo=timezone.utc)
    return value.astimezone(timezone.utc)


def normalize_email(email: str) -> str:
    return email.strip().lower()


def hash_secret(value: str) -> str:
    return hashlib.sha256(value.encode("utf-8")).hexdigest()


def _verification_code_hash(user_id: UUID, verification_id: UUID, code: str) -> str:
    # A six-digit OTP has low entropy; HMAC prevents offline guessing if the
    # verification table is exposed without the server-only rate-limit secret.
    # Binding the digest to the user and row ID also prevents cross-account and
    # resend collisions in the table's unique token_hash column.
    secret = _rate_secret()
    message = f"rahgo-email-verification:{user_id}:{verification_id}:{code}"
    return hmac.new(secret.encode("utf-8"), message.encode("utf-8"), hashlib.sha256).hexdigest()


def _rate_key(value: str, secret: str) -> str:
    return hmac.new(secret.encode("utf-8"), value.encode("utf-8"), hashlib.sha256).hexdigest()


def _rate_secret() -> str:
    secret = os.getenv("RAHGO_RATE_LIMIT_SECRET", "").strip()
    if len(secret) < 32:
        raise AuthError("Account services are not configured securely yet.", 503)
    return secret


def _check_rate_limit(db: Session, action: str, ip: str, email: str | None) -> tuple[str, str | None]:
    secret = _rate_secret()
    ip_hash = _rate_key(ip or "unknown", secret)
    subject_hash = _rate_key(normalize_email(email), secret) if email else None
    cutoff = now_utc() - RATE_WINDOW

    # Successful sign-ins must never consume the failure budget. For login,
    # scope the threshold to the exact IP/email pair so one remote attacker
    # cannot lock the victim's email account from unrelated addresses.
    if action == "login":
        failed_count = db.scalar(
            select(func.count()).select_from(AuthAttempt).where(
                AuthAttempt.action == action,
                AuthAttempt.ip_hash == ip_hash,
                AuthAttempt.subject_hash == subject_hash,
                AuthAttempt.succeeded.is_(False),
                AuthAttempt.created_at >= cutoff,
            )
        ) or 0
        if failed_count >= RATE_LIMIT:
            raise AuthError("Too many failed sign-in attempts from this network. Please try again later.", 429)
    else:
        ip_count = db.scalar(
            select(func.count()).select_from(AuthAttempt).where(
                AuthAttempt.action == action,
                AuthAttempt.ip_hash == ip_hash,
                AuthAttempt.succeeded.is_(False),
                AuthAttempt.created_at >= cutoff,
            )
        ) or 0
        subject_count = 0
        if subject_hash:
            subject_count = db.scalar(
                select(func.count()).select_from(AuthAttempt).where(
                    AuthAttempt.action == action,
                    AuthAttempt.subject_hash == subject_hash,
                    AuthAttempt.succeeded.is_(False),
                    AuthAttempt.created_at >= cutoff,
                )
            ) or 0
        if ip_count >= RATE_LIMIT or subject_count >= RATE_LIMIT:
            raise AuthError("Too many failed attempts. Please try again later.", 429)
    return ip_hash, subject_hash


def _record_attempt(
    db: Session,
    action: str,
    ip_hash: str,
    subject_hash: str | None,
    succeeded: bool,
) -> None:
    db.add(AuthAttempt(
        action=action,
        ip_hash=ip_hash,
        subject_hash=subject_hash,
        succeeded=succeeded,
    ))


def _smtp_config() -> dict[str, str | int | bool]:
    host = os.getenv("SMTP_HOST", "").strip()
    sender = os.getenv("SMTP_FROM", "").strip()
    username = os.getenv("SMTP_USERNAME", "").strip()
    password = os.getenv("SMTP_PASSWORD", "")
    app_url = os.getenv("RAHGO_PUBLIC_APP_URL", "").strip().rstrip("/")
    if not host or not sender or not username or not password or not app_url.startswith("https://"):
        raise AuthError("Email verification service is not fully configured.", 503)
    return {
        "host": host,
        "port": int(os.getenv("SMTP_PORT", "587")),
        "username": username,
        "password": password,
        "sender": sender,
        "app_url": app_url,
        "use_ssl": os.getenv("SMTP_USE_SSL", "false").lower() == "true",
    }


def _send_email(recipient: str, subject: str, text_body: str) -> None:
    config = _smtp_config()
    message = EmailMessage()
    message["From"] = str(config["sender"])
    message["To"] = recipient
    message["Subject"] = subject
    message.set_content(text_body)

    if bool(config["use_ssl"]):
        with smtplib.SMTP_SSL(str(config["host"]), int(config["port"]), timeout=15) as smtp:
            if config["username"]:
                smtp.login(str(config["username"]), str(config["password"]))
            smtp.send_message(message)
    else:
        with smtplib.SMTP(str(config["host"]), int(config["port"]), timeout=15) as smtp:
            smtp.ehlo()
            smtp.starttls()
            smtp.ehlo()
            if config["username"]:
                smtp.login(str(config["username"]), str(config["password"]))
            smtp.send_message(message)


def _make_link(path: str, token: str) -> str:
    config = _smtp_config()
    return f'{config["app_url"]}{path}?token={quote(token)}'


def _check_password(password: str) -> None:
    if len(password) < 12 or len(password) > 128:
        raise AuthError("Password must be between 12 and 128 characters.")
    if not any(ch.islower() for ch in password) or not any(ch.isupper() for ch in password) or not any(ch.isdigit() for ch in password):
        raise AuthError("Password must include upper-case, lower-case and numeric characters.")


def register_user(
    db: Session,
    *,
    full_name: str,
    email: str,
    password: str,
    password_confirmation: str,
    terms_accepted: bool,
    privacy_accepted: bool,
    ip_address: str,
    country_code: str | None = None,
    preferred_language: str = "en",
) -> None:
    normalized_email = normalize_email(email)
    ip_hash, subject_hash = _check_rate_limit(db, "register", ip_address, normalized_email)
    if not terms_accepted or not privacy_accepted:
        raise AuthError("You must accept the Terms and Privacy Policy.")
    if password != password_confirmation:
        raise AuthError("Password confirmation does not match.")
    _check_password(password)
    config = _smtp_config()

    existing = db.scalar(select(User).where(User.email == normalized_email))
    if existing is not None:
        # Do not disclose whether an address is already registered.
        _record_attempt(db, "register", ip_hash, subject_hash, True)
        db.commit()
        return

    raw_code = f"{secrets.randbelow(1_000_000):06d}"
    user = User(
        full_name=full_name.strip(),
        email=normalized_email,
        password_hash=PASSWORD_HASHER.hash(password),
        account_status="pending_email",
        terms_accepted_at=now_utc(),
        privacy_accepted_at=now_utc(),
        terms_version=os.getenv("RAHGO_TERMS_VERSION", "1.0"),
        privacy_version=os.getenv("RAHGO_PRIVACY_VERSION", "1.0"),
        country_code=country_code.upper() if country_code else None,
        preferred_language=preferred_language,
    )
    db.add(user)
    db.flush()
    verification_id = uuid.uuid4()
    db.add(EmailVerificationToken(
        id=verification_id,
        user_id=user.id,
        token_hash=_verification_code_hash(user.id, verification_id, raw_code),
        expires_at=now_utc() + VERIFY_TTL,
    ))
    _record_attempt(db, "register", ip_hash, subject_hash, True)

    _send_email(
        normalized_email,
        "Your RAHGO email verification code",
        "Welcome to RAHGO. Enter this six-digit verification code on the RAHGO "
        "registration page:\n\n"
        f"{raw_code}\n\nThis code expires in 10 minutes. RAHGO staff will never "
        "ask you to share it. If you did not create this account, ignore this message.",
    )
    db.commit()


def verify_email(db: Session, *, email: str, code: str, ip_address: str) -> None:
    normalized_email = normalize_email(email)
    ip_hash, subject_hash = _check_rate_limit(db, "verify_email", ip_address, normalized_email)
    valid_format = len(code) == 6 and code.isascii() and code.isdigit()
    user = db.scalar(
        select(User).where(
            User.email == normalized_email,
            User.account_status == "pending_email",
        )
    ) if valid_format else None
    record = db.scalar(
        select(EmailVerificationToken)
        .where(
            EmailVerificationToken.user_id == user.id,
            EmailVerificationToken.consumed_at.is_(None),
        )
        .order_by(EmailVerificationToken.created_at.desc())
    ) if user is not None else None
    code_matches = (
        user is not None
        and record is not None
        and hmac.compare_digest(
            record.token_hash,
            _verification_code_hash(user.id, record.id, code),
        )
    ) if valid_format else False
    if (
        user is None
        or record is None
        or not code_matches
        or _as_utc(record.expires_at) <= now_utc()
    ):
        _record_attempt(db, "verify_email", ip_hash, subject_hash, False)
        db.commit()
        raise AuthError("The verification code is incorrect or expired.")
    user.email_verified_at = now_utc()
    user.account_status = "active"
    record.consumed_at = now_utc()
    _record_attempt(db, "verify_email", ip_hash, subject_hash, True)
    db.commit()


def login_user(db: Session, *, email: str, password: str, ip_address: str) -> tuple[User, str]:
    normalized_email = normalize_email(email)
    ip_hash, subject_hash = _check_rate_limit(db, "login", ip_address, normalized_email)
    user = db.scalar(select(User).where(User.email == normalized_email))
    candidate_hash = user.password_hash if user is not None else DUMMY_PASSWORD_HASH
    verified = False
    try:
        verified = PASSWORD_HASHER.verify(candidate_hash, password)
    except (VerifyMismatchError, VerificationError, InvalidHashError):
        verified = False
    if not verified or user is None or user.account_status != "active" or user.email_verified_at is None:
        _record_attempt(db, "login", ip_hash, subject_hash, False)
        db.commit()
        raise AuthError("Email or password is incorrect, or the account is not active.", 401)

    # Rehash with current Argon2 parameters when they have changed.
    if PASSWORD_HASHER.check_needs_rehash(user.password_hash):
        user.password_hash = PASSWORD_HASHER.hash(password)

    raw_session = secrets.token_urlsafe(48)
    db.add(UserSession(
        user_id=user.id,
        session_token_hash=hash_secret(raw_session),
        expires_at=now_utc() + SESSION_TTL,
        ip_address=ip_address[:45] if ip_address else None,
    ))
    _record_attempt(db, "login", ip_hash, subject_hash, True)
    db.commit()
    return user, raw_session


def current_user_from_session(db: Session, raw_session: str | None) -> User | None:
    if not raw_session:
        return None
    session = db.scalar(
        select(UserSession).where(
            UserSession.session_token_hash == hash_secret(raw_session),
            UserSession.revoked_at.is_(None),
        )
    )
    if session is None or _as_utc(session.expires_at) <= now_utc():
        return None
    user = db.get(User, session.user_id)
    if user is None or user.account_status != "active" or user.email_verified_at is None:
        return None
    return user


def logout_user(db: Session, raw_session: str | None) -> None:
    if not raw_session:
        return
    session = db.scalar(
        select(UserSession).where(
            UserSession.session_token_hash == hash_secret(raw_session),
            UserSession.revoked_at.is_(None),
        )
    )
    if session is not None:
        session.revoked_at = now_utc()
        db.commit()


def request_password_reset(db: Session, *, email: str, ip_address: str) -> None:
    _smtp_config()
    normalized_email = normalize_email(email)
    ip_hash, subject_hash = _check_rate_limit(db, "password_reset", ip_address, normalized_email)
    # Always return the same API response, whether an account exists or not.
    user = db.scalar(select(User).where(User.email == normalized_email, User.account_status == "active"))
    if user is not None:
        config = _smtp_config()
        raw_token = secrets.token_urlsafe(32)
        db.add(PasswordResetToken(
            user_id=user.id,
            token_hash=hash_secret(raw_token),
            expires_at=now_utc() + RESET_TTL,
        ))
        reset_url = f'{config["app_url"]}/reset-password?token={quote(raw_token)}'
        _send_email(
            normalized_email,
            "Reset your RAHGO password",
            "Use this one-time link to reset your RAHGO password:\n\n"
            f"{reset_url}\n\nThis link expires in 30 minutes. If you did not request a reset, ignore this message.",
        )
    _record_attempt(db, "password_reset", ip_hash, subject_hash, True)
    db.commit()


def reset_password(db: Session, *, token: str, new_password: str, confirmation: str) -> None:
    if new_password != confirmation:
        raise AuthError("Password confirmation does not match.")
    _check_password(new_password)
    record = db.scalar(select(PasswordResetToken).where(PasswordResetToken.token_hash == hash_secret(token)))
    if record is None or record.consumed_at is not None or _as_utc(record.expires_at) <= now_utc():
        raise AuthError("This password reset link is invalid or expired.")
    user = db.get(User, record.user_id)
    if user is None or user.account_status != "active":
        raise AuthError("This password reset link is invalid or expired.")
    user.password_hash = PASSWORD_HASHER.hash(new_password)
    record.consumed_at = now_utc()
    # Revoke all existing sessions after a password reset.
    sessions = db.scalars(select(UserSession).where(UserSession.user_id == user.id, UserSession.revoked_at.is_(None))).all()
    for session in sessions:
        session.revoked_at = now_utc()
    db.commit()


def resend_verification_email(db: Session, *, email: str, ip_address: str) -> None:
    normalized_email = normalize_email(email)
    ip_hash, subject_hash = _check_rate_limit(db, "resend_verification", ip_address, normalized_email)
    config = _smtp_config()
    user = db.scalar(select(User).where(User.email == normalized_email, User.account_status == "pending_email"))
    if user is not None:
        old_tokens = db.scalars(select(EmailVerificationToken).where(EmailVerificationToken.user_id == user.id, EmailVerificationToken.consumed_at.is_(None))).all()
        for old_token in old_tokens:
            old_token.consumed_at = now_utc()
        raw_code = f"{secrets.randbelow(1_000_000):06d}"
        verification_id = uuid.uuid4()
        db.add(EmailVerificationToken(
            id=verification_id,
            user_id=user.id,
            token_hash=_verification_code_hash(user.id, verification_id, raw_code),
            expires_at=now_utc() + VERIFY_TTL,
        ))
        _send_email(
            normalized_email,
            "Your RAHGO email verification code",
            "Enter this new six-digit verification code on the RAHGO registration page:\n\n"
            f"{raw_code}\n\nThis code expires in 10 minutes. If you did not request it, ignore this message.",
        )
    _record_attempt(db, "resend_verification", ip_hash, subject_hash, True)
    db.commit()

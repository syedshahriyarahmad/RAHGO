from datetime import timedelta

import pytest
from sqlalchemy import create_engine, select
from sqlalchemy.orm import Session

from app.models import Base, EmailVerificationToken, User, UserSession
from app.services.auth import (
    AuthError, current_user_from_session, login_user, logout_user,
    register_user, reset_password, verify_email,
)


@pytest.fixture()
def session(monkeypatch):
    engine = create_engine("sqlite+pysqlite:///:memory:")
    Base.metadata.create_all(engine)
    monkeypatch.setenv("RAHGO_RATE_LIMIT_SECRET", "x" * 48)
    monkeypatch.setenv("SMTP_HOST", "smtp.test")
    monkeypatch.setenv("SMTP_PORT", "587")
    monkeypatch.setenv("SMTP_FROM", "no-reply@rahgo.test")
    monkeypatch.setenv("SMTP_USERNAME", "test-smtp-user")
    monkeypatch.setenv("SMTP_PASSWORD", "test-smtp-password")
    monkeypatch.setenv("RAHGO_PUBLIC_APP_URL", "https://rahgo.test")
    with Session(engine) as db:
        yield db


def test_registration_creates_pending_user_and_hashed_token(session, monkeypatch):
    sent = []
    monkeypatch.setattr("app.services.auth._send_email", lambda to, subject, body: sent.append((to, subject, body)))
    register_user(
        session, full_name="Sample User", email="USER@example.test",
        password="CorrectHorse2026", password_confirmation="CorrectHorse2026",
        terms_accepted=True, privacy_accepted=True, ip_address="203.0.113.2",
    )
    user = session.scalar(select(User).where(User.email == "user@example.test"))
    token = session.scalar(select(EmailVerificationToken).where(EmailVerificationToken.user_id == user.id))
    assert user is not None and user.account_status == "pending_email"
    assert user.password_hash != "CorrectHorse2026"
    assert token is not None and len(token.token_hash) == 64
    assert sent and "verify-email?token=" in sent[0][2]


def test_email_verification_activates_account_and_is_one_time(session, monkeypatch):
    sent = []
    monkeypatch.setattr("app.services.auth._send_email", lambda to, subject, body: sent.append(body))
    register_user(
        session, full_name="Sample User", email="user@example.test",
        password="CorrectHorse2026", password_confirmation="CorrectHorse2026",
        terms_accepted=True, privacy_accepted=True, ip_address="203.0.113.3",
    )
    token_record = session.scalar(select(EmailVerificationToken))
    # The raw token is sent through the injected mailer; extract it from test email.
    from urllib.parse import parse_qs, urlparse
    raw = parse_qs(urlparse(sent[0].splitlines()[2]).query)["token"][0]
    verify_email(session, token=raw)
    user = session.get(User, token_record.user_id)
    assert user.account_status == "active" and user.email_verified_at is not None
    with pytest.raises(AuthError):
        verify_email(session, token=raw)


def test_login_requires_verified_email_and_logout_revokes_session(session, monkeypatch):
    sent = []
    monkeypatch.setattr("app.services.auth._send_email", lambda to, subject, body: sent.append(body))
    register_user(
        session, full_name="Sample User", email="user@example.test",
        password="CorrectHorse2026", password_confirmation="CorrectHorse2026",
        terms_accepted=True, privacy_accepted=True, ip_address="203.0.113.4",
    )
    with pytest.raises(AuthError):
        login_user(session, email="user@example.test", password="CorrectHorse2026", ip_address="203.0.113.4")
    from urllib.parse import parse_qs, urlparse
    raw = parse_qs(urlparse(sent[0].splitlines()[2]).query)["token"][0]
    verify_email(session, token=raw)
    user, session_token = login_user(session, email="user@example.test", password="CorrectHorse2026", ip_address="203.0.113.4")
    assert current_user_from_session(session, session_token).id == user.id
    logout_user(session, session_token)
    assert current_user_from_session(session, session_token) is None


def test_password_reset_revokes_existing_sessions(session, monkeypatch):
    sent = []
    monkeypatch.setattr("app.services.auth._send_email", lambda to, subject, body: sent.append(body))
    register_user(
        session, full_name="Sample User", email="user@example.test",
        password="CorrectHorse2026", password_confirmation="CorrectHorse2026",
        terms_accepted=True, privacy_accepted=True, ip_address="203.0.113.5",
    )
    from urllib.parse import parse_qs, urlparse
    verification = parse_qs(urlparse(sent[0].splitlines()[2]).query)["token"][0]
    verify_email(session, token=verification)
    user, session_token = login_user(session, email="user@example.test", password="CorrectHorse2026", ip_address="203.0.113.5")
    from app.services.auth import request_password_reset
    request_password_reset(session, email="user@example.test", ip_address="203.0.113.5")
    raw = parse_qs(urlparse(sent[1].splitlines()[2]).query)["token"][0]
    reset_password(session, token=raw, new_password="NewStrongPassword2026", confirmation="NewStrongPassword2026")
    assert current_user_from_session(session, session_token) is None
    _, new_session = login_user(session, email="user@example.test", password="NewStrongPassword2026", ip_address="203.0.113.5")
    assert new_session

import re
from urllib.parse import parse_qs, urlparse

import pytest
from datetime import datetime, timezone
from argon2 import PasswordHasher, Type
from sqlalchemy import create_engine, select
from sqlalchemy.orm import Session

from app.models import Base, EmailVerificationToken, User, UserSession
from app.services.auth import (
    AuthError, _verification_code_hash, current_user_from_session,
    login_user, logout_user, register_user, reset_password, verify_email,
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


def _verification_code(body: str) -> str:
    match = re.search(r"([0-9]{6})", body)
    assert match is not None
    return match.group(1)


def test_registration_creates_pending_user_and_hashed_otp(session, monkeypatch):
    sent = []
    monkeypatch.setattr("app.services.auth._send_email", lambda to, subject, body: sent.append((to, subject, body)))
    register_user(
        session, full_name="Sample User", email="USER@example.test",
        password="CorrectHorse2026", password_confirmation="CorrectHorse2026",
        terms_accepted=True, privacy_accepted=True, ip_address="203.0.113.2",
    )
    user = session.scalar(select(User).where(User.email == "user@example.test"))
    record = session.scalar(select(EmailVerificationToken).where(EmailVerificationToken.user_id == user.id))
    code = _verification_code(sent[0][2])
    assert user is not None and user.account_status == "pending_email"
    assert user.password_hash != "CorrectHorse2026"
    assert record is not None and record.token_hash == _verification_code_hash(user.id, record.id, code)
    assert "expires in 10 minutes" in sent[0][2]
    assert "verify-email?token=" not in sent[0][2]
    assert "https://" not in sent[0][2]


def test_email_verification_activates_account_and_is_one_time(session, monkeypatch):
    sent = []
    monkeypatch.setattr("app.services.auth._send_email", lambda to, subject, body: sent.append(body))
    register_user(
        session, full_name="Sample User", email="user@example.test",
        password="CorrectHorse2026", password_confirmation="CorrectHorse2026",
        terms_accepted=True, privacy_accepted=True, ip_address="203.0.113.3",
    )
    token_record = session.scalar(select(EmailVerificationToken))
    code = _verification_code(sent[0])
    verify_email(session, email="user@example.test", code=code, ip_address="203.0.113.3")
    user = session.get(User, token_record.user_id)
    assert user.account_status == "active" and user.email_verified_at is not None
    with pytest.raises(AuthError):
        verify_email(session, email="user@example.test", code=code, ip_address="203.0.113.3")


def test_invalid_otp_does_not_activate_account(session, monkeypatch):
    sent = []
    monkeypatch.setattr("app.services.auth._send_email", lambda to, subject, body: sent.append(body))
    register_user(
        session, full_name="Sample User", email="user@example.test",
        password="CorrectHorse2026", password_confirmation="CorrectHorse2026",
        terms_accepted=True, privacy_accepted=True, ip_address="203.0.113.6",
    )
    actual_code = _verification_code(sent[0])
    wrong_code = "000000" if actual_code != "000000" else "000001"
    with pytest.raises(AuthError):
        verify_email(session, email="user@example.test", code=wrong_code, ip_address="203.0.113.6")
    user = session.scalar(select(User).where(User.email == "user@example.test"))
    assert user.account_status == "pending_email"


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
    code = _verification_code(sent[0])
    verify_email(session, email="user@example.test", code=code, ip_address="203.0.113.4")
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
    verification_code = _verification_code(sent[0])
    verify_email(session, email="user@example.test", code=verification_code, ip_address="203.0.113.5")
    user, session_token = login_user(session, email="user@example.test", password="CorrectHorse2026", ip_address="203.0.113.5")
    from app.services.auth import request_password_reset
    request_password_reset(session, email="user@example.test", ip_address="203.0.113.5")
    raw_reset_token = parse_qs(urlparse(sent[1].splitlines()[2]).query)["token"][0]
    reset_password(session, token=raw_reset_token, new_password="NewStrongPassword2026", confirmation="NewStrongPassword2026")
    assert current_user_from_session(session, session_token) is None
    _, new_session = login_user(session, email="user@example.test", password="NewStrongPassword2026", ip_address="203.0.113.5")
    assert new_session



def _active_user(session, email="login-rate@example.test"):
    user = User(
        full_name="Rate Limit User",
        email=email,
        password_hash=PasswordHasher(type=Type.ID).hash("CorrectHorse2026"),
        account_status="active",
        email_verified_at=datetime.now(timezone.utc),
    )
    session.add(user)
    session.commit()
    return user


def test_successful_logins_do_not_consume_the_failed_login_budget(session):
    _active_user(session)

    for _ in range(6):
        user, token = login_user(
            session,
            email="login-rate@example.test",
            password="CorrectHorse2026",
            ip_address="203.0.113.60",
        )
        assert user.email == "login-rate@example.test"
        assert token


def test_failed_login_attempts_from_another_ip_do_not_lock_the_account(session):
    _active_user(session)

    for _ in range(5):
        with pytest.raises(AuthError) as error:
            login_user(
                session,
                email="login-rate@example.test",
                password="WrongPassword2026",
                ip_address="198.51.100.44",
            )
        assert error.value.status_code == 401

    user, token = login_user(
        session,
        email="login-rate@example.test",
        password="CorrectHorse2026",
        ip_address="203.0.113.61",
    )
    assert user.email == "login-rate@example.test"
    assert token


def test_repeated_failed_logins_from_same_ip_and_email_are_throttled(session):
    _active_user(session)

    for _ in range(5):
        with pytest.raises(AuthError) as error:
            login_user(
                session,
                email="login-rate@example.test",
                password="WrongPassword2026",
                ip_address="203.0.113.62",
            )
        assert error.value.status_code == 401

    with pytest.raises(AuthError) as blocked:
        login_user(
            session,
            email="login-rate@example.test",
            password="CorrectHorse2026",
            ip_address="203.0.113.62",
        )
    assert blocked.value.status_code == 429

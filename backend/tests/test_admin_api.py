from __future__ import annotations

from argon2 import PasswordHasher, Type
from cryptography.fernet import Fernet
from fastapi.testclient import TestClient
from fastapi import HTTPException
import pytest
from datetime import datetime, timezone
from app.admin_auth_api import HASHER
from sqlalchemy import create_engine
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

from app.admin_auth_api import current_admin, _check_rate, _digest
from app.database import get_db
from app.main import app
from app.models import (
    AdminAuthAttempt, AdminPermission, AdminRole, AdminRolePermission, AdminSession,
    AdminUser, AdminUserRole, Base, User,
)


def build_client(monkeypatch, *, dashboard_permission=True):
    monkeypatch.setenv("RAHGO_RATE_LIMIT_SECRET", "r" * 48)
    monkeypatch.setenv("RAHGO_TOTP_ENCRYPTION_KEY", Fernet.generate_key().decode())
    monkeypatch.setenv("RAHGO_CORS_ORIGINS", "https://rahgo.test")
    engine = create_engine("sqlite+pysqlite:///:memory:", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(engine)
    db = Session(engine)
    user = User(
        full_name="Super Admin",
        email="admin@example.test",
        password_hash=PasswordHasher(type=Type.ID).hash("StrongAdminPassword2026"),
        account_status="active",
        email_verified_at=datetime.now(timezone.utc),
    )
    db.add(user)
    db.flush()
    admin = AdminUser(user_id=user.id, status="active", mfa_enabled=False)
    role = AdminRole(name="SUPER_ADMIN")
    db.add_all([admin, role])
    db.flush()
    db.add(AdminUserRole(admin_user_id=admin.id, role_id=role.id))
    if dashboard_permission:
        permission = AdminPermission(permission_key="dashboard.read")
        db.add(permission)
        db.flush()
        db.add(AdminRolePermission(role_id=role.id, permission_id=permission.id))
    db.commit()

    def override_db():
        yield db

    app.dependency_overrides[get_db] = override_db
    client = TestClient(app, base_url="https://rahgo.test")
    return client, db, user, admin


def teardown(client, db):
    client.close()
    db.close()
    app.dependency_overrides.clear()


def test_admin_login_uses_separate_cookie_and_profile():
    from pytest import MonkeyPatch
    mp = MonkeyPatch()
    client, db, user, admin = build_client(mp)
    try:
        assert db.get(User, user.id) is not None
        stored_admin = db.scalar(__import__("sqlalchemy").select(AdminUser).where(AdminUser.user_id == user.id))
        assert stored_admin is not None and stored_admin.status == "active"
        assert user.account_status == "active"
        assert HASHER.verify(user.password_hash, "StrongAdminPassword2026") is True
        response = client.post("/api/v1/admin/auth/login", json={
            "email": user.email,
            "password": "StrongAdminPassword2026",
        })
        assert response.status_code == 200, response.json()
        assert HASHER.verify(user.password_hash, "StrongAdminPassword2026") is True
        assert "rahgo_admin_session" in response.cookies
        assert "rahgo_session" not in response.cookies
        profile = client.get("/api/v1/admin/auth/me")
        assert profile.status_code == 200
        assert profile.json()["email"] == user.email
        assert profile.json()["mfa_enabled"] is False
    finally:
        teardown(client, db)
        mp.undo()


def test_admin_routes_enforce_role_permission():
    from pytest import MonkeyPatch
    mp = MonkeyPatch()
    client, db, user, admin = build_client(mp, dashboard_permission=False)
    try:
        login = client.post("/api/v1/admin/auth/login", json={
            "email": user.email, "password": "StrongAdminPassword2026",
        })
        assert login.status_code == 200, login.json()
        response = client.get("/api/v1/admin/overview")
        assert response.status_code == 403
    finally:
        teardown(client, db)
        mp.undo()


def test_admin_mfa_enrollment_is_confirmed_before_login_requirement():
    from pytest import MonkeyPatch
    import pyotp
    mp = MonkeyPatch()
    client, db, user, admin = build_client(mp)
    try:
        login = client.post("/api/v1/admin/auth/login", json={
            "email": user.email, "password": "StrongAdminPassword2026",
        })
        assert login.status_code == 200, login.json()

        enrollment = client.post("/api/v1/admin/auth/mfa/enroll", headers={"Origin": "https://rahgo.test"})
        assert enrollment.status_code == 200
        secret = enrollment.json()["secret"]
        code = pyotp.TOTP(secret).now()
        confirmed = client.post("/api/v1/admin/auth/mfa/confirm", json={"code": code}, headers={"Origin": "https://rahgo.test"})
        assert confirmed.status_code == 200
        assert confirmed.json()["mfa_enabled"] is True

        logout = client.post("/api/v1/admin/auth/logout", headers={"Origin": "https://rahgo.test"})
        assert logout.status_code == 200
        missing_code = client.post("/api/v1/admin/auth/login", json={
            "email": user.email, "password": "StrongAdminPassword2026",
        })
        assert missing_code.status_code == 401
        valid_code = client.post("/api/v1/admin/auth/login", json={
            "email": user.email,
            "password": "StrongAdminPassword2026",
            "totp_code": pyotp.TOTP(secret).now(),
        })
        assert valid_code.status_code == 200
    finally:
        teardown(client, db)
        mp.undo()



def test_admin_login_rate_limit_counts_only_failed_attempts_for_same_ip_email_pair(monkeypatch):
    from pytest import MonkeyPatch
    mp = MonkeyPatch()
    client, db, user, admin = build_client(mp)
    try:
        ip_hash = _digest("203.0.113.90")
        other_ip_hash = _digest("198.51.100.90")
        email_hash = _digest(user.email)

        db.add_all([
            AdminAuthAttempt(ip_hash=ip_hash, email_hash=email_hash, succeeded=True)
            for _ in range(5)
        ])
        db.add_all([
            AdminAuthAttempt(ip_hash=other_ip_hash, email_hash=email_hash, succeeded=False)
            for _ in range(5)
        ])
        db.commit()

        # Successes and failures from a different IP cannot lock this account.
        _check_rate(db, "203.0.113.90", user.email)

        db.add_all([
            AdminAuthAttempt(ip_hash=ip_hash, email_hash=email_hash, succeeded=False)
            for _ in range(5)
        ])
        db.commit()
        with pytest.raises(HTTPException) as blocked:
            _check_rate(db, "203.0.113.90", user.email)
        assert blocked.value.status_code == 429
    finally:
        teardown(client, db)
        mp.undo()

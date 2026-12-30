from __future__ import annotations

from datetime import datetime, timezone

import pyotp
from cryptography.fernet import Fernet
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, select
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

from app.database import get_db
from app.main import app
from app.models import AdminUser, AdminPermission, AdminUserRole, AdminRolePermission, Base, User


def client_for_bootstrap(monkeypatch):
    monkeypatch.setenv("RAHGO_ADMIN_BOOTSTRAP_TOKEN","b"*48)
    monkeypatch.setenv("RAHGO_RATE_LIMIT_SECRET","r"*48)
    monkeypatch.setenv("RAHGO_TOTP_ENCRYPTION_KEY",Fernet.generate_key().decode())
    monkeypatch.setenv("RAHGO_CORS_ORIGINS","https://rahgo.test")
    engine=create_engine("sqlite+pysqlite:///:memory:",connect_args={"check_same_thread":False},poolclass=StaticPool)
    Base.metadata.create_all(engine)
    db=Session(engine)
    def override_db():
        yield db
    app.dependency_overrides[get_db]=override_db
    return TestClient(app,base_url="https://rahgo.test"),db


def teardown(client,db):
    client.close();db.close();app.dependency_overrides.clear()


def test_bootstrap_creates_one_super_admin_and_rejects_second_use(monkeypatch):
    client,db=client_for_bootstrap(monkeypatch)
    try:
        denied=client.post("/api/v1/admin/auth/bootstrap",headers={"x-rahgo-bootstrap-token":"wrong"},json={
            "full_name":"Primary Admin","email":"syedshahriyarcer@gmail.com","password":"StrongPassword2026"
        })
        assert denied.status_code==404
        wrong_owner=client.post("/api/v1/admin/auth/bootstrap",headers={"x-rahgo-bootstrap-token":"b"*48},json={
            "full_name":"Not Owner","email":"not-owner@example.com","password":"StrongPassword2026"
        })
        assert wrong_owner.status_code==403
        response=client.post("/api/v1/admin/auth/bootstrap",headers={"x-rahgo-bootstrap-token":"b"*48},json={
            "full_name":"Primary Admin","email":"syedshahriyarcer@gmail.com","password":"StrongPassword2026"
        })
        assert response.status_code==201
        body=response.json()
        assert body["role"]=="SUPER_ADMIN"
        assert body["mfa_enabled"] is False
        user=db.scalar(select(User).where(User.email=="syedshahriyarcer@gmail.com"))
        admin=db.scalar(select(AdminUser).where(AdminUser.user_id==user.id))
        # Bootstrap does not falsely claim mailbox verification. SMTP/email
        # verification must be completed through the real email flow.
        assert user.email_verified_at is None
        assert admin.status=="active"
        assert admin.mfa_enabled is False
        assert db.scalar(select(AdminPermission.id).where(AdminPermission.permission_key=="opportunities.publish")) is not None
        second=client.post("/api/v1/admin/auth/bootstrap",headers={"x-rahgo-bootstrap-token":"b"*48},json={
            "full_name":"Second Admin","email":"second@example.com","password":"AnotherStrongPassword2026"
        })
        assert second.status_code==409
    finally:
        teardown(client,db)


def test_bootstrapped_admin_must_enable_mfa_before_privileged_operations(monkeypatch):
    client,db=client_for_bootstrap(monkeypatch)
    try:
        created=client.post("/api/v1/admin/auth/bootstrap",headers={"x-rahgo-bootstrap-token":"b"*48},json={
            "full_name":"Primary Admin","email":"syedshahriyarcer@gmail.com","password":"StrongPassword2026"
        })
        assert created.status_code==201
        login=client.post("/api/v1/admin/auth/login",json={"email":"syedshahriyarcer@gmail.com","password":"StrongPassword2026"})
        assert login.status_code==200
        blocked=client.get("/api/v1/admin/overview")
        assert blocked.status_code==403
        enrollment=client.post("/api/v1/admin/auth/mfa/enroll",headers={"Origin":"https://rahgo.test"})
        assert enrollment.status_code==200
        secret=enrollment.json()["secret"]
        confirmation=client.post("/api/v1/admin/auth/mfa/confirm",json={"code":pyotp.TOTP(secret).now()},headers={"Origin":"https://rahgo.test"})
        assert confirmation.status_code==200
        assert confirmation.json()["mfa_enabled"] is True
        overview=client.get("/api/v1/admin/overview")
        assert overview.status_code==200
    finally:
        teardown(client,db)

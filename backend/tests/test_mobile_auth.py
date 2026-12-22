from __future__ import annotations

import hashlib
from datetime import datetime, timedelta, timezone

from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

from app.auth_api import get_current_user
from app.database import get_db
from app.main import app
from app.models import Base, DeviceRegistration, User, UserSession


def setup_mobile_client():
    engine=create_engine("sqlite+pysqlite:///:memory:",connect_args={"check_same_thread":False},poolclass=StaticPool)
    Base.metadata.create_all(engine)
    db=Session(engine)
    user=User(
        full_name="Mobile User",email="mobile@example.com",
        password_hash="not-used",account_status="active",
        email_verified_at=datetime.now(timezone.utc),
    )
    db.add(user);db.flush()
    raw_token="m"*64
    db.add(UserSession(
        user_id=user.id,session_token_hash=hashlib.sha256(raw_token.encode()).hexdigest(),
        expires_at=datetime.now(timezone.utc)+timedelta(days=5),
    ))
    db.commit()
    def override_db():
        yield db
    app.dependency_overrides[get_db]=override_db
    return TestClient(app,base_url="https://rahgo.test"),db,user,raw_token


def teardown(client,db):
    client.close();db.close();app.dependency_overrides.clear()


def test_mobile_bearer_token_auth_and_device_registration():
    client,db,user,token=setup_mobile_client()
    try:
        headers={"Authorization":"Bearer "+token}
        me=client.get("/api/v1/auth/me",headers=headers)
        assert me.status_code==200,me.json()
        assert me.json()["email"]==user.email

        registered=client.post("/api/v1/devices/push-token",headers=headers,json={
            "expo_push_token":"ExpoPushToken[ABCDEFGHIJKLMNOPQRSTUVWXYZ123456]",
            "platform":"android",
            "device_id":"test-device",
        })
        assert registered.status_code==201,registered.json()
        row=db.query(DeviceRegistration).one()
        assert row.user_id==user.id
        assert row.is_active is True

        removed=client.request("DELETE","/api/v1/devices/push-token",headers=headers,json={
            "expo_push_token":row.expo_push_token,"platform":"android",
        })
        assert removed.status_code==200,removed.json()
        db.refresh(row)
        assert row.is_active is False

        logout=client.post("/api/v1/auth/mobile/logout",headers=headers)
        assert logout.status_code==200
        blocked=client.get("/api/v1/auth/me",headers=headers)
        assert blocked.status_code==401
    finally:
        teardown(client,db)


def test_invalid_bearer_header_is_rejected():
    client,db,user,token=setup_mobile_client()
    try:
        response=client.get("/api/v1/auth/me",headers={"Authorization":"Basic "+token})
        assert response.status_code==401
    finally:
        teardown(client,db)

from __future__ import annotations

from fastapi.testclient import TestClient
from sqlalchemy import create_engine, select
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

from app.admin_auth_api import current_admin
from app.database import get_db
from app.main import app
from app.models import (
    AdminPermission, AdminRole, AdminRolePermission, AdminUser, AdminUserRole,
    AgentTask, Base, SystemSetting, User,
)


def build_agent_admin():
    engine=create_engine("sqlite+pysqlite:///:memory:",connect_args={"check_same_thread":False},poolclass=StaticPool)
    Base.metadata.create_all(engine)
    db=Session(engine)
    user=User(full_name="Agent Admin",email="agents@example.com",password_hash="hash",account_status="active")
    db.add(user);db.flush()
    admin=AdminUser(user_id=user.id,status="active",mfa_enabled=True)
    role=AdminRole(name="AGENT_OPERATOR")
    db.add_all([admin,role]);db.flush()
    db.add(AdminUserRole(admin_user_id=admin.id,role_id=role.id));db.flush()
    for key in ("agents.read","agents.control"):
        permission=AdminPermission(permission_key=key)
        db.add(permission);db.flush()
        db.add(AdminRolePermission(role_id=role.id,permission_id=permission.id))
    db.flush()
    def override_db():
        yield db
    app.dependency_overrides[get_db]=override_db
    app.dependency_overrides[current_admin]=lambda:admin
    return TestClient(app,base_url="https://rahgo.test"),db,admin


def teardown(client,db):
    client.close();db.close();app.dependency_overrides.clear()


def test_agent_registry_marks_unimplemented_roles_and_discovery_paused():
    client,db,admin=build_agent_admin()
    try:
        response=client.get("/api/v1/admin/agents")
        assert response.status_code==200,response.json()
        data=response.json()
        discovery=next(item for item in data["items"] if item["id"]=="discovery")
        scholarship=next(item for item in data["items"] if item["id"]=="scholarship-discovery")
        assert discovery["implemented"] is True
        assert discovery["status"]=="paused"
        assert scholarship["implemented"] is False
        assert scholarship["status"]=="not_connected"
    finally:
        teardown(client,db)


def test_discovery_agent_can_be_started_and_paused():
    client,db,admin=build_agent_admin()
    try:
        started=client.post("/api/v1/admin/agents/discovery/control",json={"action":"start"})
        assert started.status_code==200,started.json()
        setting=db.get(SystemSetting,"agent-control:discovery")
        assert setting.value["status"]=="running"

        paused=client.post("/api/v1/admin/agents/discovery/control",json={"action":"pause"})
        assert paused.status_code==200,paused.json()
        db.refresh(setting)
        assert setting.value["status"]=="paused"
    finally:
        teardown(client,db)


def test_unimplemented_agent_cannot_be_started():
    client,db,admin=build_agent_admin()
    try:
        response=client.post("/api/v1/admin/agents/scholarship-discovery/control",json={"action":"start"})
        assert response.status_code==409
        assert "does not have an executable integration" in response.json()["detail"]
    finally:
        teardown(client,db)


def test_agent_task_retry_is_bounded_to_three_attempts():
    client,db,admin=build_agent_admin()
    try:
        first=AgentTask(agent_id="discovery",task_type="rss_discovery",status="failed",attempt_count=1,error_summary="temporary source timeout")
        second=AgentTask(agent_id="discovery",task_type="rss_discovery",status="failed",attempt_count=3,error_summary="persistent error")
        db.add_all([first,second]);db.commit()
        response=client.post(f"/api/v1/admin/agents/tasks/{first.id}/retry")
        assert response.status_code==200,response.json()
        db.refresh(first)
        assert first.status=="queued"
        assert first.attempt_count==2
        blocked=client.post(f"/api/v1/admin/agents/tasks/{second.id}/retry")
        assert blocked.status_code==409
    finally:
        teardown(client,db)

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
    AgentTask, Base, Opportunity, PublishingReview, Source, User,
)


def build_admin_api():
    engine=create_engine("sqlite+pysqlite:///:memory:",connect_args={"check_same_thread":False},poolclass=StaticPool)
    Base.metadata.create_all(engine)
    db=Session(engine)
    user=User(full_name="Editor",email="editor@example.test",password_hash="not-a-login-hash",account_status="active")
    db.add(user);db.flush()
    admin=AdminUser(user_id=user.id,status="active",mfa_enabled=True)
    role=AdminRole(name="EDITOR")
    db.add_all([admin,role]);db.flush()
    db.add(AdminUserRole(admin_user_id=admin.id,role_id=role.id))
    for key in ("opportunities.update","opportunities.archive"):
        permission=AdminPermission(permission_key=key)
        db.add(permission);db.flush()
        db.add(AdminRolePermission(role_id=role.id,permission_id=permission.id))
    source=Source(
        name="Provider",canonical_url="https://provider.example.test",
        domain="provider.example.test",source_type="official",collection_method="manual",
        approval_status="approved",permission_status="approved",
    )
    db.add(source);db.flush()
    opportunity=Opportunity(
        title="Published scholarship",provider_name="Provider",slug="published-scholarship",
        kind="scholarship",source_id=source.id,source_type="official",
        official_url="https://provider.example.test/opportunities/1",
        original_source_url="https://provider.example.test/opportunities/1",
        publication_status="published",verification_status="verified",status="open",
        application_fee_status="unknown",compensation_status="unknown",
    )
    db.add(opportunity);db.commit()
    def override_db():
        yield db
    app.dependency_overrides[get_db]=override_db
    app.dependency_overrides[current_admin]=lambda: admin
    return TestClient(app,base_url="https://rahgo.test"),db,admin,opportunity


def teardown(client,db):
    client.close();db.close();app.dependency_overrides.clear()


def test_material_opportunity_edit_returns_listing_to_review():
    client,db,admin,opportunity=build_admin_api()
    try:
        response=client.patch(f"/api/v1/admin/opportunities/{opportunity.id}",json={
            "description":"Updated official description requiring fresh source evidence."
        })
        assert response.status_code==200,response.json()
        db.refresh(opportunity)
        assert opportunity.publication_status=="pending_review"
        assert opportunity.verification_status=="needs_recheck"
        assert opportunity.last_verified_at is None
        assert opportunity.field_verification=={}
        review=db.scalar(select(PublishingReview).where(PublishingReview.opportunity_id==opportunity.id).order_by(PublishingReview.created_at.desc()))
        assert review is not None and review.status=="pending_review"
    finally:
        teardown(client,db)


def test_opportunity_archive_queues_search_index_removal():
    client,db,admin,opportunity=build_admin_api()
    try:
        response=client.post(f"/api/v1/admin/opportunities/{opportunity.id}/archive")
        assert response.status_code==200,response.json()
        db.refresh(opportunity)
        assert opportunity.publication_status=="archived"
        assert opportunity.archived_at is not None
        task=db.scalar(select(AgentTask).where(AgentTask.task_type=="meili_delete"))
        assert task is not None and task.status=="queued"
    finally:
        teardown(client,db)


def test_opportunity_edit_requires_explicit_permission():
    client,db,admin,opportunity=build_admin_api()
    try:
        app.dependency_overrides[current_admin]=lambda: admin
        from app.models import AdminRolePermission
        permission=db.scalar(select(AdminPermission).where(AdminPermission.permission_key=="opportunities.update"))
        db.query(AdminRolePermission).filter_by(permission_id=permission.id).delete()
        db.commit()
        response=client.patch(f"/api/v1/admin/opportunities/{opportunity.id}",json={"description":"Attempted edit without the matching role permission."})
        assert response.status_code==403
    finally:
        teardown(client,db)

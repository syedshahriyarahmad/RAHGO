from __future__ import annotations

from uuid import UUID

from fastapi.testclient import TestClient
from sqlalchemy import create_engine, select
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

from app.admin_auth_api import current_admin
from app.database import get_db
from app.main import app
from app.models import (
    AdminPermission, AdminRole, AdminRolePermission, AdminUser, AdminUserRole,
    Base, Country, Opportunity, PublishingReview, Source, SourceDiscoveryCandidate,
    User,
)


def build_discovery_admin():
    engine=create_engine("sqlite+pysqlite:///:memory:",connect_args={"check_same_thread":False},poolclass=StaticPool)
    Base.metadata.create_all(engine)
    db=Session(engine)
    user=User(full_name="Discovery Reviewer",email="discovery-reviewer@example.com",password_hash="hash",account_status="active")
    db.add(user);db.flush()
    admin=AdminUser(user_id=user.id,status="active",mfa_enabled=True)
    role=AdminRole(name="DISCOVERY_REVIEWER")
    db.add_all([admin,role]);db.flush()
    db.add(AdminUserRole(admin_user_id=admin.id,role_id=role.id));db.flush()
    for key in ("agents.read","opportunities.create","opportunities.reject"):
        permission=AdminPermission(permission_key=key)
        db.add(permission);db.flush()
        db.add(AdminRolePermission(role_id=role.id,permission_id=permission.id))
    source=Source(
        name="Official university source",
        canonical_url="https://university.example.org/",
        domain="university.example.org",
        source_type="official_provider",
        collection_method="rss",
        approval_status="approved",
        permission_status="approved",
        health_status="healthy",
    )
    db.add(source);db.flush()
    candidate=SourceDiscoveryCandidate(
        source_id=source.id,
        title="Fully funded research scholarship",
        normalized_title="fully funded research scholarship",
        canonical_url="https://university.example.org/scholarships/research-2027",
        summary="Official announcement for a research scholarship.",
        published_at_raw="2027-01-10",
        status="pending_review",
    )
    duplicate=SourceDiscoveryCandidate(
        source_id=source.id,
        title="Same scholarship duplicate",
        normalized_title="same scholarship duplicate",
        canonical_url="https://university.example.org/scholarships/research-2027-duplicate",
        summary="Duplicate candidate",
        status="duplicate",
    )
    db.add_all([candidate,duplicate,Country(country_code="PK",name="Pakistan")]);db.commit()
    def override_db():
        yield db
    app.dependency_overrides[get_db]=override_db
    app.dependency_overrides[current_admin]=lambda:admin
    return TestClient(app,base_url="https://rahgo.test"),db,admin,source,candidate,duplicate


def teardown(client,db):
    client.close();db.close();app.dependency_overrides.clear()


def test_admin_lists_private_source_discovery_candidates():
    client,db,admin,source,candidate,duplicate=build_discovery_admin()
    try:
        response=client.get("/api/v1/admin/discoveries?status=pending_review")
        assert response.status_code==200,response.json()
        items=response.json()["items"]
        assert len(items)==1
        assert items[0]["id"]==str(candidate.id)
        assert items[0]["source_name"]=="Official university source"
    finally:
        teardown(client,db)


def test_admin_converts_candidate_to_private_unverified_opportunity_draft():
    client,db,admin,source,candidate,duplicate=build_discovery_admin()
    try:
        response=client.post(f"/api/v1/admin/discoveries/{candidate.id}/create-draft",json={
            "kind":"scholarship",
            "country_code":"PK",
            "degree_level":"Master",
            "funding_type":"Fully Funded",
            "reviewer_notes":"Candidate title and official source URL checked; remaining facts need verification."
        })
        assert response.status_code==201,response.json()
        body=response.json()
        opportunity=db.get(Opportunity,UUID(body["opportunity_id"]))
        assert opportunity is not None
        assert opportunity.title=="Fully funded research scholarship"
        assert opportunity.official_url==candidate.canonical_url
        assert opportunity.source_id==source.id
        assert opportunity.publication_status=="pending_review"
        assert opportunity.verification_status=="unverified"
        assert opportunity.country_code=="PK"
        assert db.scalar(select(PublishingReview).where(PublishingReview.opportunity_id==opportunity.id)) is not None
        db.refresh(candidate)
        assert candidate.status=="draft_created"
        assert candidate.created_opportunity_id==opportunity.id
        public=client.get("/api/v1/opportunities/"+opportunity.slug)
        assert public.status_code==404
    finally:
        teardown(client,db)


def test_duplicate_candidate_cannot_be_promoted_to_draft():
    client,db,admin,source,candidate,duplicate=build_discovery_admin()
    try:
        response=client.post(f"/api/v1/admin/discoveries/{duplicate.id}/create-draft",json={
            "kind":"scholarship",
            "reviewer_notes":"Cannot promote a candidate already identified as a duplicate."
        })
        assert response.status_code==409
    finally:
        teardown(client,db)


def test_rejected_candidate_requires_a_reason_and_is_audited():
    client,db,admin,source,candidate,duplicate=build_discovery_admin()
    try:
        response=client.post(f"/api/v1/admin/discoveries/{candidate.id}/reject",json={"reason":"Not an official opportunity announcement."})
        assert response.status_code==200,response.json()
        db.refresh(candidate)
        assert candidate.status=="rejected"
        assert candidate.review_reason=="Not an official opportunity announcement."
    finally:
        teardown(client,db)

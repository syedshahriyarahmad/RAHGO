from datetime import datetime, timezone
from uuid import uuid4

import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import Session

from app.models import (
    AdminPermission, AdminRole, AdminRolePermission, AdminUser, AdminUserRole,
    Base, Opportunity, Source, University, VerificationRecord,
)
from app.services.publishing import PublishingRejected, approve_and_publish


@pytest.fixture()
def session():
    engine = create_engine("sqlite+pysqlite:///:memory:")
    Base.metadata.create_all(engine)
    with Session(engine) as db:
        yield db


def setup_admin(db: Session, *, active=True, mfa=True, permission=True):
    user = __import__("app.models", fromlist=["User"]).User(
        full_name="Reviewer", email="reviewer@example.test", password_hash="not-a-real-login"
    )
    db.add(user)
    db.flush()
    admin = AdminUser(user_id=user.id, status="active" if active else "pending_bootstrap", mfa_enabled=mfa)
    role = AdminRole(name="publisher")
    db.add_all([admin, role])
    db.flush()
    db.add(AdminUserRole(admin_user_id=admin.id, role_id=role.id))
    if permission:
        perm = AdminPermission(permission_key="opportunities.publish")
        db.add(perm)
        db.flush()
        db.add(AdminRolePermission(role_id=role.id, permission_id=perm.id))
    db.flush()
    return admin


def setup_draft(db: Session, *, source_approved=True):
    country = __import__("app.models", fromlist=["Country"]).Country(country_code="PK", name="Pakistan", region="Asia")
    db.add(country)
    source = Source(
        name="Official provider", canonical_url="https://provider.example.org",
        domain="provider.example.org", source_type="official_provider",
        collection_method="manual",
        approval_status="approved" if source_approved else "pending_review",
        permission_status="approved" if source_approved else "not_reviewed",
    )
    db.add(source)
    db.flush()
    opportunity = Opportunity(
        title="Test research position", provider_name="Official provider", slug="test-research-position",
        kind="research", country_code="PK",
        official_url="https://provider.example.org/opportunities/1",
        original_source_url="https://provider.example.org/opportunities/1",
        source_id=source.id,
    )
    db.add(opportunity)
    db.flush()
    values = {
        "title": opportunity.title,
        "provider": opportunity.provider_name,
        "official_url": opportunity.official_url,
    }
    for field, value in values.items():
        db.add(VerificationRecord(
            opportunity_id=opportunity.id,
            source_id=source.id,
            field_name=field,
            checked_value=value,
            evidence_url="https://provider.example.org/opportunities/1",
            result="confirmed",
        ))
    db.flush()
    return opportunity, source


def test_approved_mfa_admin_can_publish_evidence_backed_record(session):
    admin = setup_admin(session)
    opportunity, _ = setup_draft(session)
    result = approve_and_publish(session, opportunity_id=opportunity.id, reviewer_admin_id=admin.id)
    assert result.publication_status == "published"
    assert result.verification_status == "verified"
    assert result.published_at is not None


@pytest.mark.parametrize("options, message", [
    ({"active": False}, "active administrator"),
    ({"mfa": False}, "MFA"),
    ({"permission": False}, "permission"),
])
def test_publishing_requires_active_mfa_admin_permission(session, options, message):
    admin = setup_admin(session, **options)
    opportunity, _ = setup_draft(session)
    with pytest.raises(PublishingRejected, match=message):
        approve_and_publish(session, opportunity_id=opportunity.id, reviewer_admin_id=admin.id)


def test_publishing_requires_source_permission(session):
    admin = setup_admin(session)
    opportunity, _ = setup_draft(session, source_approved=False)
    with pytest.raises(PublishingRejected, match="Source and collection permission"):
        approve_and_publish(session, opportunity_id=opportunity.id, reviewer_admin_id=admin.id)


def test_publishing_requires_field_level_evidence(session):
    admin = setup_admin(session)
    opportunity, source = setup_draft(session)
    row = session.query(VerificationRecord).filter_by(opportunity_id=opportunity.id, field_name="provider").one()
    session.delete(row)
    session.flush()
    with pytest.raises(PublishingRejected, match="provider"):
        approve_and_publish(session, opportunity_id=opportunity.id, reviewer_admin_id=admin.id)

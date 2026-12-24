from datetime import datetime, timezone
from uuid import uuid4

import pytest
from sqlalchemy import create_engine, text
from sqlalchemy.orm import Session

from app.models import (
    AdminPermission, AdminRole, AdminRolePermission, AdminUser, AdminUserRole,
    Base, Opportunity, Source, University, VerificationRecord,
)
from app.services.publishing import PublishingRejected, approve_and_publish, update_catalog_publication_state


@pytest.fixture()
def session():
    engine = create_engine("sqlite+pysqlite:///:memory:")
    Base.metadata.create_all(engine)
    with engine.begin() as connection:
        connection.execute(text("""
            CREATE TABLE catalog_sources (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                canonical_url TEXT NOT NULL UNIQUE,
                domain TEXT NOT NULL,
                source_type TEXT NOT NULL,
                permission_status TEXT NOT NULL,
                approval_status TEXT NOT NULL,
                health_status TEXT NOT NULL,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP
            )
        """))
        connection.execute(text("CREATE TABLE catalog_countries (code CHAR(2) PRIMARY KEY)"))
        connection.execute(text("INSERT INTO catalog_countries (code) VALUES ('PK')"))
        connection.execute(text("""
            CREATE TABLE catalog_opportunities (
                id TEXT PRIMARY KEY,
                slug TEXT NOT NULL UNIQUE,
                title TEXT NOT NULL,
                kind TEXT NOT NULL,
                provider_name TEXT NOT NULL,
                country_code CHAR(2),
                location_text TEXT,
                description TEXT NOT NULL,
                eligibility_summary TEXT,
                benefits JSON NOT NULL DEFAULT '[]',
                deadline DATETIME,
                deadline_timezone TEXT,
                official_url TEXT NOT NULL,
                source_url TEXT NOT NULL,
                discovered_at DATETIME NOT NULL,
                last_checked_at DATETIME,
                verification_status TEXT NOT NULL,
                publication_status TEXT NOT NULL,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (source_url) REFERENCES catalog_sources(canonical_url)
            )
        """))
        connection.execute(text("""
            CREATE VIEW catalog_public_discovery AS
            SELECT o.id, o.slug, o.title, o.kind, o.provider_name, o.country_code,
                   o.location_text, o.description, o.eligibility_summary, o.benefits,
                   o.deadline, o.deadline_timezone, o.official_url, o.source_url,
                   o.discovered_at, o.last_checked_at, o.verification_status, o.publication_status
            FROM catalog_opportunities o
            JOIN catalog_sources s ON s.canonical_url = o.source_url
            WHERE o.publication_status = 'approved'
              AND o.verification_status = 'verified'
              AND s.approval_status = 'approved'
              AND s.permission_status = 'allowed'
        """))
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
    catalogue = session.execute(
        text("SELECT slug, provider_name, source_url, verification_status, publication_status FROM catalog_opportunities WHERE id = :id"),
        {"id": str(opportunity.id)},
    ).mappings().one()
    assert catalogue["slug"] == opportunity.slug
    assert catalogue["provider_name"] == "Official provider"
    assert catalogue["source_url"] == opportunity.original_source_url
    assert catalogue["verification_status"] == "verified"
    assert catalogue["publication_status"] == "approved"
    public_count = session.execute(text("SELECT count(*) FROM catalog_public_discovery")).scalar_one()
    assert public_count == 1
    catalogue_source = session.execute(
        text("SELECT approval_status, permission_status FROM catalog_sources WHERE canonical_url = :url"),
        {"url": opportunity.original_source_url},
    ).mappings().one()
    assert catalogue_source["approval_status"] == "approved"
    assert catalogue_source["permission_status"] == "allowed"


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



def test_publishing_rejects_source_url_outside_approved_domain(session):
    admin = setup_admin(session)
    opportunity, _ = setup_draft(session)
    opportunity.original_source_url = "https://unapproved.example.net/opportunities/1"
    session.flush()

    with pytest.raises(PublishingRejected, match="Original source URL must match"):
        approve_and_publish(session, opportunity_id=opportunity.id, reviewer_admin_id=admin.id)



def test_catalogue_visibility_is_removed_when_admin_reopens_review(session):
    admin = setup_admin(session)
    opportunity, _ = setup_draft(session)
    approve_and_publish(session, opportunity_id=opportunity.id, reviewer_admin_id=admin.id)

    update_catalog_publication_state(
        session,
        opportunity_id=opportunity.id,
        publication_status="pending_review",
        verification_status="unverified",
    )
    row = session.execute(
        text("SELECT publication_status, verification_status FROM catalog_opportunities WHERE id = :id"),
        {"id": str(opportunity.id)},
    ).mappings().one()
    assert row["publication_status"] == "pending_review"
    assert row["verification_status"] == "unverified"



def test_publishing_does_not_override_restricted_catalogue_source(session):
    admin = setup_admin(session)
    opportunity, _ = setup_draft(session)
    session.execute(
        text("""
            INSERT INTO catalog_sources
                (name, canonical_url, domain, source_type, permission_status, approval_status, health_status)
            VALUES
                ('Restricted source', :url, 'provider.example.org', 'official', 'restricted', 'approved', 'not_tested')
        """),
        {"url": opportunity.original_source_url},
    )
    session.flush()

    with pytest.raises(PublishingRejected, match="Catalogue source permission"):
        approve_and_publish(session, opportunity_id=opportunity.id, reviewer_admin_id=admin.id)

"""Human-review publication gate for RAHGO opportunity records.

AI workers may create drafts and verification evidence. Only this service can
transition a record into the public catalogue, and it requires an active MFA
admin with the explicit opportunities.publish permission.
"""
from __future__ import annotations

from datetime import datetime, timezone
from urllib.parse import urlsplit
from uuid import UUID

from sqlalchemy import JSON, bindparam, select, text
from sqlalchemy.orm import Session

from app.models import (
    AdminPermission,
    AdminRolePermission,
    AgentTask,
    AdminUser,
    AdminUserRole,
    AuditLog,
    Opportunity,
    PublishingReview,
    Source,
    VerificationRecord,
)


class PublishingRejected(RuntimeError):
    pass


def sync_catalog_opportunity(db: Session, *, opportunity: Opportunity, source: Source, provider_name: str) -> None:
    """Mirror a fully approved legacy admin record into the restricted public catalogue.

    The public API and browser fallback read catalog_public_discovery. Admin review
    currently edits the legacy opportunities table, so publication must write both
    representations in the same database transaction.
    """
    allowed_kinds = {
        "scholarship", "internship", "job", "fellowship", "grant",
        "research", "admission", "course", "competition", "conference", "other",
    }
    if opportunity.kind not in allowed_kinds:
        raise PublishingRejected("Opportunity kind is not supported by the public catalogue.")

    source_url = opportunity.original_source_url
    parsed_source_url = urlsplit(source_url)
    if parsed_source_url.scheme != "https" or not parsed_source_url.hostname:
        raise PublishingRejected("A valid HTTPS source URL is required for the public catalogue.")

    # catalog_opportunities.source_url references catalog_sources.canonical_url.
    # Store the exact evidence URL as an approved catalogue source so the public
    # listing retains a working source link rather than a fabricated root URL.
    db.execute(
        text("""
            INSERT INTO catalog_sources
                (name, canonical_url, domain, source_type, permission_status, approval_status, health_status)
            VALUES
                (:name, :canonical_url, :domain, :source_type, 'allowed', 'approved', :health_status)
            ON CONFLICT (canonical_url) DO NOTHING
        """),
        {
            "name": source.name,
            "canonical_url": source_url,
            "domain": parsed_source_url.hostname.lower(),
            "source_type": source.source_type or "official",
            "health_status": source.health_status or "not_tested",
        },
    )
    catalogue_source = db.execute(
        text("SELECT domain, approval_status, permission_status FROM catalog_sources WHERE canonical_url = :url"),
        {"url": source_url},
    ).mappings().first()
    if (
        catalogue_source is None
        or catalogue_source["domain"].lower() != parsed_source_url.hostname.lower()
        or catalogue_source["approval_status"] != "approved"
        or catalogue_source["permission_status"] != "allowed"
    ):
        raise PublishingRejected("Catalogue source permission is not approved and allowed.")

    existing = db.execute(
        text("SELECT id FROM catalog_opportunities WHERE slug = :slug"),
        {"slug": opportunity.slug},
    ).first()
    if existing is not None and str(existing[0]) != str(opportunity.id):
        raise PublishingRejected("A different public catalogue record already uses this slug.")

    country_code = opportunity.country_code.upper() if opportunity.country_code else None
    if country_code:
        country_exists = db.execute(
            text("SELECT 1 FROM catalog_countries WHERE code = :code"),
            {"code": country_code},
        ).first()
        if country_exists is None:
            country_code = None

    statement = text("""
        INSERT INTO catalog_opportunities (
            id, slug, title, kind, provider_name, country_code, location_text,
            description, eligibility_summary, benefits, deadline, deadline_timezone,
            official_url, source_url, discovered_at, last_checked_at,
            verification_status, publication_status
        ) VALUES (
            :id, :slug, :title, :kind, :provider_name, :country_code, :location_text,
            :description, :eligibility_summary, :benefits, :deadline, :deadline_timezone,
            :official_url, :source_url, :discovered_at, :last_checked_at,
            'verified', 'approved'
        )
        ON CONFLICT (id) DO UPDATE SET
            slug = EXCLUDED.slug,
            title = EXCLUDED.title,
            kind = EXCLUDED.kind,
            provider_name = EXCLUDED.provider_name,
            country_code = EXCLUDED.country_code,
            location_text = EXCLUDED.location_text,
            description = EXCLUDED.description,
            eligibility_summary = EXCLUDED.eligibility_summary,
            benefits = EXCLUDED.benefits,
            deadline = EXCLUDED.deadline,
            deadline_timezone = EXCLUDED.deadline_timezone,
            official_url = EXCLUDED.official_url,
            source_url = EXCLUDED.source_url,
            last_checked_at = EXCLUDED.last_checked_at,
            verification_status = 'verified',
            publication_status = 'approved',
            updated_at = CURRENT_TIMESTAMP
    """).bindparams(bindparam("benefits", type_=JSON))
    db.execute(statement, {
        "id": str(opportunity.id),
        "slug": opportunity.slug,
        "title": opportunity.title,
        "kind": opportunity.kind,
        "provider_name": provider_name,
        "country_code": country_code,
        "location_text": opportunity.city,
        "description": opportunity.description or "",
        "eligibility_summary": None,
        "benefits": opportunity.benefits or [],
        "deadline": opportunity.deadline,
        "deadline_timezone": opportunity.deadline_timezone,
        "official_url": opportunity.official_url,
        "source_url": source_url,
        "discovered_at": opportunity.discovered_at,
        "last_checked_at": datetime.now(timezone.utc),
    })


def update_catalog_publication_state(
    db: Session, *, opportunity_id: UUID, publication_status: str, verification_status: str
) -> None:
    """Remove changed, rejected or archived legacy records from public discovery."""
    bind = db.get_bind()
    if bind.dialect.name == "sqlite":
        table_exists = db.execute(
            text("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'catalog_opportunities'")
        ).first()
        if table_exists is None:
            return
    db.execute(
        text("""
            UPDATE catalog_opportunities
            SET publication_status = :publication_status,
                verification_status = :verification_status,
                updated_at = CURRENT_TIMESTAMP
            WHERE id = :opportunity_id
        """),
        {
            "publication_status": publication_status,
            "verification_status": verification_status,
            "opportunity_id": str(opportunity_id),
        },
    )


def _has_publish_permission(db: Session, admin: AdminUser) -> bool:
    statement = (
        select(AdminPermission.id)
        .join(AdminRolePermission, AdminRolePermission.permission_id == AdminPermission.id)
        .join(AdminUserRole, AdminUserRole.role_id == AdminRolePermission.role_id)
        .where(
            AdminUserRole.admin_user_id == admin.id,
            AdminPermission.permission_key == "opportunities.publish",
        )
    )
    return db.scalar(statement) is not None


def approve_and_publish(
    db: Session,
    *,
    opportunity_id: UUID,
    reviewer_admin_id: UUID,
    request_ip: str | None = None,
) -> Opportunity:
    """Approve and publish only when admin/source/field-evidence checks pass."""
    admin = db.get(AdminUser, reviewer_admin_id)
    if admin is None or admin.status != "active":
        raise PublishingRejected("Reviewer is not an active administrator.")
    if not admin.mfa_enabled:
        raise PublishingRejected("MFA must be enabled for publishing.")
    if not _has_publish_permission(db, admin):
        raise PublishingRejected("Reviewer lacks opportunities.publish permission.")

    opportunity = db.get(Opportunity, opportunity_id)
    if opportunity is None:
        raise PublishingRejected("Opportunity draft does not exist.")
    if opportunity.publication_status == "published":
        raise PublishingRejected("Opportunity is already published.")

    if not opportunity.official_url.startswith("https://"):
        raise PublishingRejected("An HTTPS official provider URL is required.")
    if not opportunity.original_source_url.startswith("https://"):
        raise PublishingRejected("An HTTPS original source URL is required.")
    if not opportunity.source_id:
        raise PublishingRejected("Opportunity must be linked to an approved source.")

    source = db.get(Source, opportunity.source_id)
    if source is None:
        raise PublishingRejected("Source record does not exist.")
    if source.approval_status != "approved" or source.permission_status != "approved":
        raise PublishingRejected("Source and collection permission must be approved.")
    official_host = urlsplit(opportunity.official_url).hostname
    source_host = urlsplit(opportunity.original_source_url).hostname
    if not official_host or official_host.lower() != source.domain.lower():
        raise PublishingRejected("Official opportunity URL must match the approved source domain.")
    if not source_host or source_host.lower() != source.domain.lower():
        raise PublishingRejected("Original source URL must match the approved source domain.")

    evidence = db.scalars(
        select(VerificationRecord).where(
            VerificationRecord.opportunity_id == opportunity.id,
            VerificationRecord.result == "confirmed",
        )
    ).all()
    confirmed_fields = {
        row.field_name
        for row in evidence
        if row.evidence_url.startswith("https://") and row.checked_value is not None
    }
    provider_name = opportunity.provider_name
    if not provider_name and opportunity.provider_organization_id:
        from app.models import Organization
        provider = db.get(Organization, opportunity.provider_organization_id)
        provider_name = provider.name if provider else None
    elif not provider_name and opportunity.university_id:
        from app.models import University
        university = db.get(University, opportunity.university_id)
        provider_name = university.name if university else None
    actual_required_values = {
        "title": opportunity.title,
        "provider": provider_name,
        "official_url": opportunity.official_url,
    }
    for field_name, actual_value in actual_required_values.items():
        matching = [
            row for row in evidence
            if row.field_name == field_name
            and row.evidence_url.startswith("https://")
            and row.checked_value is not None
            and actual_value is not None
            and row.checked_value.strip() == str(actual_value).strip()
        ]
        if not matching:
            confirmed_fields.discard(field_name)
    required_fields = {"title", "provider", "official_url"}
    if not required_fields.issubset(confirmed_fields):
        missing = sorted(required_fields - confirmed_fields)
        raise PublishingRejected("Missing confirmed evidence for: " + ", ".join(missing))

    # Facts that are populated must carry their own verification evidence.
    conditional_fields = {
        "deadline": opportunity.deadline is not None,
        "application_url": opportunity.application_url is not None,
        "funding_type": opportunity.funding_type is not None,
        "salary_amount": opportunity.salary_amount is not None,
        "stipend_amount": opportunity.stipend_amount is not None,
        "application_fee_amount": opportunity.application_fee_amount is not None,
        "tuition_fee_amount": opportunity.tuition_fee_amount is not None,
        "visa_sponsorship": opportunity.visa_sponsorship is not None,
    }
    for field_name, populated in conditional_fields.items():
        if populated:
            actual_value = getattr(opportunity, field_name, None)
            if isinstance(actual_value, list):
                actual_value = ", ".join(str(value) for value in actual_value)
            matching = [
                row for row in evidence
                if row.field_name == field_name
                and row.evidence_url.startswith("https://")
                and row.result == "confirmed"
                and row.checked_value is not None
                and str(row.checked_value).strip() == str(actual_value).strip()
            ]
            if not matching:
                raise PublishingRejected(f"Populated field '{field_name}' does not have matching confirmed source evidence.")

    now = datetime.now(timezone.utc)
    opportunity.publication_status = "published"
    opportunity.verification_status = "verified"
    opportunity.status = "open" if not opportunity.deadline or opportunity.deadline >= now else "expired"
    opportunity.last_verified_at = now
    opportunity.last_checked_at = now
    opportunity.published_at = now

    sync_catalog_opportunity(
        db, opportunity=opportunity, source=source, provider_name=str(provider_name)
    )

    db.add(PublishingReview(
        opportunity_id=opportunity.id,
        status="approved",
        reviewer_id=admin.id,
        decision="approve",
        decision_reason="Passed source, evidence and permission checks.",
        decided_at=now,
    ))
    db.add(AgentTask(
        agent_id="search-indexer",
        source_id=source.id,
        task_type="meili_index",
        status="queued",
        input_payload={"opportunity_id": str(opportunity.id)},
        output_payload=None,
        created_by_admin_id=admin.id,
    ))
    db.add(AuditLog(
        actor_type="admin",
        actor_id=admin.user_id,
        action="opportunity.publish",
        resource_type="opportunity",
        resource_id=opportunity.id,
        ip_address=request_ip,
        metadata_json={"source_id": str(source.id), "evidence_fields": sorted(confirmed_fields)},
    ))
    db.flush()
    return opportunity

"""Human-review publication gate for RAHGO opportunity records.

AI workers may create drafts and verification evidence. Only this service can
transition a record into the public catalogue, and it requires an active MFA
admin with the explicit opportunities.publish permission.
"""
from __future__ import annotations

from datetime import datetime, timezone
from uuid import UUID

from sqlalchemy import select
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

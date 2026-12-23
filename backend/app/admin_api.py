"""Administrator management APIs; every endpoint enforces server-side RBAC."""
from __future__ import annotations

from datetime import datetime, timezone
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, Request
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from .admin_auth_api import current_admin, require_permission
from .database import get_db
from .models import (
    AdminUser, AuditLog, Country, Opportunity, Organization, University,
    OrganizationVerification, PublishingReview, Source, User,
    VerificationRecord,
)
from .schemas import PublicOpportunity
from .services.publishing import PublishingRejected, approve_and_publish
from .admin_schemas import (
    AdminOpportunityCreate, AdminOpportunityUpdate, AdminRejectRequest, FieldEvidenceReviewRequest, OrganizationReviewRequest,
    SourceApprovalRequest, SourceCreateRequest, SourceUpdateRequest,
    UserStatusRequest,
)

router = APIRouter(prefix="/api/v1/admin", tags=["admin-management"])


def _audit(db: Session, admin: AdminUser, action: str, kind: str, object_id: UUID, request: Request, metadata: dict | None = None):
    db.add(AuditLog(
        actor_type="admin",
        actor_id=admin.user_id,
        action=action,
        resource_type=kind,
        resource_id=object_id,
        ip_address=(request.client.host[:45] if request.client else None),
        metadata_json=metadata or {},
    ))


def _source_summary(source: Source) -> dict:
    return {
        "id": str(source.id), "name": source.name, "canonical_url": source.canonical_url,
        "domain": source.domain, "source_type": source.source_type,
        "collection_method": source.collection_method,
        "category_coverage": source.category_coverage or [],
        "approval_status": source.approval_status,
        "permission_status": source.permission_status,
        "health_status": source.health_status,
        "last_checked_at": source.last_checked_at.isoformat() if source.last_checked_at else None,
        "last_success_at": source.last_success_at.isoformat() if source.last_success_at else None,
        "last_error": source.last_error,
        "notes": source.notes,
    }


@router.get("/me")
def admin_profile(admin: AdminUser = Depends(current_admin), db: Session = Depends(get_db)):
    from .models import AdminRole, AdminUserRole
    user = db.get(User, admin.user_id)
    roles = db.scalars(
        select(AdminRole).join(AdminUserRole, AdminUserRole.role_id == AdminRole.id)
        .where(AdminUserRole.admin_user_id == admin.id)
    ).all()
    return {
        "id": str(admin.id),
        "name": user.full_name if user else "",
        "email": user.email if user else "",
        "mfa_enabled": admin.mfa_enabled,
        "roles": [role.name for role in roles],
    }


@router.get("/overview")
def overview(
    admin: AdminUser = Depends(require_permission("dashboard.read")),
    db: Session = Depends(get_db),
):
    def count(model, *conditions):
        return db.scalar(select(func.count()).select_from(model).where(*conditions)) if conditions else db.scalar(select(func.count()).select_from(model))
    return {
        "users_total": count(User),
        "users_active": count(User, User.account_status == "active"),
        "users_pending_email": count(User, User.account_status == "pending_email"),
        "opportunities_total": count(Opportunity),
        "opportunities_pending": count(Opportunity, Opportunity.publication_status == "pending_review"),
        "opportunities_published": count(Opportunity, Opportunity.publication_status == "published"),
        "opportunities_expired": count(Opportunity, Opportunity.publication_status == "expired"),
        "sources_total": count(Source),
        "sources_pending": count(Source, Source.approval_status == "pending_review"),
        "organizations_total": count(Organization),
        "organizations_pending": count(Organization, Organization.verification_status == "pending"),
    }


@router.get("/opportunities")
def list_admin_opportunities(
    status: str | None = None,
    kind: str | None = None,
    q: str | None = Query(default=None, max_length=180),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=30, ge=1, le=100),
    admin: AdminUser = Depends(require_permission("opportunities.read")),
    db: Session = Depends(get_db),
):
    query = select(Opportunity)
    if status:
        query = query.where(Opportunity.publication_status == status)
    if kind:
        query = query.where(Opportunity.kind == kind)
    if q:
        term = f"%{q.strip()}%"
        query = query.where(Opportunity.title.ilike(term))
    total = db.scalar(select(func.count()).select_from(query.subquery())) or 0
    rows = db.scalars(query.order_by(Opportunity.updated_at.desc()).offset((page-1)*page_size).limit(page_size)).all()
    return {
        "items": [
            {
                "id": str(row.id), "title": row.title, "slug": row.slug, "kind": row.kind,
                "country_code": row.country_code, "deadline": row.deadline.isoformat() if row.deadline else None,
                "publication_status": row.publication_status, "verification_status": row.verification_status,
                "source_id": str(row.source_id) if row.source_id else None,
                "created_at": row.created_at.isoformat(), "updated_at": row.updated_at.isoformat(),
            } for row in rows
        ],
        "page": page, "page_size": page_size, "total": total,
    }


@router.get("/opportunities/{opportunity_id}/review")
def opportunity_review_detail(
    opportunity_id: UUID,
    admin: AdminUser = Depends(require_permission("verification.read")),
    db: Session = Depends(get_db),
):
    opportunity = db.get(Opportunity, opportunity_id)
    if opportunity is None:
        raise HTTPException(status_code=404, detail="Opportunity not found.")
    source = db.get(Source, opportunity.source_id) if opportunity.source_id else None
    evidence = db.scalars(select(VerificationRecord).where(VerificationRecord.opportunity_id == opportunity.id)).all()
    reviews = db.scalars(select(PublishingReview).where(PublishingReview.opportunity_id == opportunity.id).order_by(PublishingReview.created_at.desc())).all()
    return {
        "opportunity": {
            "id": str(opportunity.id), "title": opportunity.title, "provider_name": opportunity.provider_name, "slug": opportunity.slug,
            "kind": opportunity.kind, "description": opportunity.description,
            "official_url": opportunity.official_url, "application_url": opportunity.application_url,
            "original_source_url": opportunity.original_source_url,
            "deadline": opportunity.deadline.isoformat() if opportunity.deadline else None,
            "funding_type": opportunity.funding_type, "country_code": opportunity.country_code,
            "publication_status": opportunity.publication_status,
            "verification_status": opportunity.verification_status,
            "field_verification": opportunity.field_verification or {},
            "quality_flags": opportunity.quality_flags or [],
        },
        "source": _source_summary(source) if source else None,
        "evidence": [
            {"id": str(item.id), "field_name": item.field_name, "checked_value": item.checked_value,
             "evidence_url": item.evidence_url, "result": item.result, "review_notes": item.review_notes}
            for item in evidence
        ],
        "reviews": [
            {"status": item.status, "decision": item.decision, "decision_reason": item.decision_reason,
             "decided_at": item.decided_at.isoformat() if item.decided_at else None}
            for item in reviews
        ],
    }


@router.post("/opportunities", status_code=201)
def create_opportunity_draft(
    payload: AdminOpportunityCreate,
    request: Request,
    admin: AdminUser = Depends(require_permission("opportunities.create")),
    db: Session = Depends(get_db),
):
    source = db.get(Source, payload.source_id)
    if source is None:
        raise HTTPException(status_code=422, detail="Source does not exist.")
    if source.approval_status != "approved" or source.permission_status != "approved":
        raise HTTPException(status_code=409, detail="Select a source that has passed permission and approval review.")
    if source.domain.lower() != payload.official_url.host.lower():
        raise HTTPException(status_code=422, detail="Official opportunity URL must match the approved source domain.")
    if db.scalar(select(Opportunity.id).where(Opportunity.slug == payload.slug)):
        raise HTTPException(status_code=409, detail="Opportunity slug already exists.")
    if payload.country_code and db.get(Country, payload.country_code.upper()) is None:
        raise HTTPException(status_code=422, detail="Country code is not in the country directory.")
    record = Opportunity(
        title=payload.title, provider_name=payload.provider_name, slug=payload.slug, kind=payload.kind, source_id=source.id,
        source_type=source.source_type, official_url=str(payload.official_url),
        original_source_url=str(payload.original_source_url),
        application_url=str(payload.application_url) if payload.application_url else None,
        description=payload.description, subcategory=payload.subcategory,
        country_code=payload.country_code.upper() if payload.country_code else None,
        city=payload.city, degree_level=payload.degree_level,
        field_of_study=payload.field_of_study, eligible_nationalities=payload.eligible_nationalities,
        funding_type=payload.funding_type, tuition_coverage=payload.tuition_coverage,
        application_fee_status=payload.application_fee_status,
        application_fee_amount=payload.application_fee_amount,
        application_fee_currency=payload.application_fee_currency,
        compensation_status=payload.compensation_status,
        salary_amount=payload.salary_amount, salary_currency=payload.salary_currency,
        stipend_amount=payload.stipend_amount, stipend_currency=payload.stipend_currency,
        tuition_fee_amount=payload.tuition_fee_amount, tuition_fee_currency=payload.tuition_fee_currency,
        tuition_status=payload.tuition_status, duration_text=payload.duration_text,
        ielts_requirement=payload.ielts_requirement, ielts_not_required=payload.ielts_not_required,
        toefl_requirement=payload.toefl_requirement, alternative_english_proof=payload.alternative_english_proof,
        entrance_exam=payload.entrance_exam, entrance_exam_required=payload.entrance_exam_required,
        english_taught=payload.english_taught, benefits=payload.benefits,
        required_documents=payload.required_documents, maximum_age=payload.maximum_age,
        minimum_gpa=payload.minimum_gpa, minimum_percentage=payload.minimum_percentage,
        opening_date=payload.opening_date, deadline=payload.deadline,
        deadline_timezone=payload.deadline_timezone, visa_sponsorship=payload.visa_sponsorship,
        publication_status="pending_review", verification_status="unverified",
        status="open", quality_flags=["admin_created_pending_verification"],
        field_verification=payload.evidence,
    )
    db.add(record)
    db.flush()
    for field_name, evidence_url in payload.evidence.items():
        if evidence_url.startswith("https://"):
            value = getattr(record, field_name, None)
            db.add(VerificationRecord(
                opportunity_id=record.id, source_id=source.id,
                field_name=field_name, checked_value=str(value) if value is not None else "Evidence attached for manual review",
                evidence_url=evidence_url, result="pending",
                reviewer_id=admin.user_id,
            ))
    db.add(PublishingReview(
        opportunity_id=record.id, status="pending_review",
        decision_reason="Admin-created record requires independent verification and publication review.",
    ))
    _audit(db, admin, "opportunity.create_draft", "opportunity", record.id, request)
    db.commit()
    return {"id": str(record.id), "slug": record.slug, "publication_status": record.publication_status, "verification_status": record.verification_status}



@router.post("/opportunities/{opportunity_id}/evidence/{field_name}")
def review_opportunity_field_evidence(
    opportunity_id: UUID,
    field_name: str,
    payload: FieldEvidenceReviewRequest,
    request: Request,
    admin: AdminUser = Depends(require_permission("verification.review")),
    db: Session = Depends(get_db),
):
    opportunity = db.get(Opportunity, opportunity_id)
    if opportunity is None:
        raise HTTPException(status_code=404, detail="Opportunity not found.")
    allowed_fields = {
        "title", "provider", "official_url", "application_url", "deadline",
        "funding_type", "country_code", "degree_level", "field_of_study",
        "eligible_nationalities", "application_fee_amount", "application_fee_status",
        "salary_amount", "stipend_amount", "compensation_status", "tuition_fee_amount",
        "tuition_status", "visa_sponsorship", "ielts_requirement", "ielts_not_required",
        "entrance_exam_required", "english_taught", "maximum_age", "minimum_gpa",
        "minimum_percentage", "duration_text", "benefits", "required_documents",
    }
    if field_name not in allowed_fields:
        raise HTTPException(status_code=422, detail="Unsupported opportunity evidence field.")
    source = db.get(Source, opportunity.source_id) if opportunity.source_id else None
    if source is None:
        raise HTTPException(status_code=409, detail="Opportunity must be linked to a source before evidence review.")
    evidence_url = str(payload.evidence_url)
    evidence_host = payload.evidence_url.host.lower()
    if evidence_host != source.domain.lower() and not evidence_host.endswith("." + source.domain.lower()):
        raise HTTPException(status_code=422, detail="Evidence must be on the approved source domain.")
    record = db.scalar(select(VerificationRecord).where(
        VerificationRecord.opportunity_id == opportunity.id,
        VerificationRecord.field_name == field_name,
        VerificationRecord.evidence_url == evidence_url,
    ))
    if record is None:
        record = VerificationRecord(
            opportunity_id=opportunity.id,
            source_id=source.id,
            field_name=field_name,
            evidence_url=evidence_url,
            result=payload.result,
        )
        db.add(record)
    actual_value = None
    if field_name == "provider":
        if opportunity.provider_organization_id:
            organization = db.get(Organization, opportunity.provider_organization_id)
            actual_value = organization.name if organization else None
        elif opportunity.university_id:
            university = db.get(University, opportunity.university_id)
            actual_value = university.name if university else None
    else:
        actual_value = getattr(opportunity, field_name, None)
    if isinstance(actual_value, list):
        actual_value = ", ".join(str(value) for value in actual_value)
    normalized_value = str(actual_value).strip() if actual_value is not None else None
    submitted_value = payload.checked_value.strip()
    if payload.result == "confirmed" and normalized_value != submitted_value:
        raise HTTPException(status_code=409, detail="The checked value does not match the current opportunity field. Update the draft first, then verify it.")
    record.checked_value = submitted_value
    record.result = payload.result
    record.reviewer_id = admin.user_id
    record.review_notes = payload.review_notes
    if payload.result == "confirmed":
        current = dict(opportunity.field_verification or {})
        current[field_name] = {"value": payload.checked_value, "evidence_url": evidence_url, "status": "confirmed"}
        opportunity.field_verification = current
    _audit(db, admin, "opportunity.field_evidence_review", "opportunity", opportunity.id, request, {
        "field_name": field_name, "result": payload.result, "evidence_url": evidence_url,
    })
    db.commit()
    return {"field_name": field_name, "result": record.result, "evidence_url": record.evidence_url}


@router.post("/opportunities/{opportunity_id}/publish")
def publish_opportunity(
    opportunity_id: UUID,
    request: Request,
    admin: AdminUser = Depends(require_permission("opportunities.publish")),
    db: Session = Depends(get_db),
):
    try:
        record = approve_and_publish(db, opportunity_id=opportunity_id, reviewer_admin_id=admin.id, request_ip=request.client.host if request.client else None)
    except PublishingRejected as error:
        db.rollback()
        raise HTTPException(status_code=409, detail=str(error)) from error
    _audit(db, admin, "opportunity.publish", "opportunity", record.id, request)
    db.commit()
    return {"id": str(record.id), "publication_status": record.publication_status, "verification_status": record.verification_status}


@router.post("/opportunities/{opportunity_id}/reject")
def reject_opportunity(
    opportunity_id: UUID,
    payload: AdminRejectRequest,
    request: Request,
    admin: AdminUser = Depends(require_permission("opportunities.reject")),
    db: Session = Depends(get_db),
):
    record = db.get(Opportunity, opportunity_id)
    if record is None:
        raise HTTPException(status_code=404, detail="Opportunity not found.")
    if record.publication_status == "published":
        raise HTTPException(status_code=409, detail="Published opportunities must be unpublished through the separate moderation action.")
    record.publication_status = "rejected"
    record.verification_status = "rejected"
    db.add(PublishingReview(
        opportunity_id=record.id, status="rejected", reviewer_id=admin.user_id,
        decision="reject", decision_reason=payload.reason, decided_at=datetime.now(timezone.utc),
    ))
    _audit(db, admin, "opportunity.reject", "opportunity", record.id, request, {"reason": payload.reason})
    db.commit()
    return {"id": str(record.id), "publication_status": record.publication_status}


@router.get("/sources")
def list_sources(
    status: str | None = None,
    q: str | None = Query(default=None, max_length=180),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=30, ge=1, le=100),
    admin: AdminUser = Depends(require_permission("sources.read")),
    db: Session = Depends(get_db),
):
    query = select(Source)
    if status:
        query = query.where(Source.approval_status == status)
    if q:
        query = query.where(Source.name.ilike(f"%{q.strip()}%"))
    total = db.scalar(select(func.count()).select_from(query.subquery())) or 0
    rows = db.scalars(query.order_by(Source.updated_at.desc()).offset((page-1)*page_size).limit(page_size)).all()
    return {"items": [_source_summary(row) for row in rows], "page": page, "page_size": page_size, "total": total}


@router.post("/sources", status_code=201)
def create_source(
    payload: SourceCreateRequest,
    request: Request,
    admin: AdminUser = Depends(require_permission("sources.create")),
    db: Session = Depends(get_db),
):
    host = payload.canonical_url.host.lower()
    existing = db.scalar(select(Source).where(Source.canonical_url == str(payload.canonical_url)))
    if existing:
        raise HTTPException(status_code=409, detail="This source URL already exists.")
    source = Source(
        name=payload.name, canonical_url=str(payload.canonical_url), domain=host,
        source_type=payload.source_type, collection_method=payload.collection_method,
        category_coverage=payload.category_coverage, permission_status="not_reviewed",
        approval_status="pending_review", health_status="not_tested", notes=payload.notes,
        rss_feed_url=str(payload.rss_feed_url) if payload.rss_feed_url else None,
        api_endpoint=str(payload.api_endpoint) if payload.api_endpoint else None,
    )
    db.add(source)
    db.flush()
    _audit(db, admin, "source.create", "source", source.id, request)
    db.commit()
    return _source_summary(source)


@router.post("/sources/{source_id}/approve")
def approve_source(
    source_id: UUID,
    payload: SourceApprovalRequest,
    request: Request,
    admin: AdminUser = Depends(require_permission("sources.approve")),
    db: Session = Depends(get_db),
):
    source = db.get(Source, source_id)
    if source is None:
        raise HTTPException(status_code=404, detail="Source not found.")
    if not payload.robots_reviewed and source.collection_method in {"rss", "crawl"}:
        raise HTTPException(status_code=409, detail="Confirm the source's robots and collection policy review.")
    if payload.permission_evidence_url.host.lower() != source.domain.lower() and not payload.permission_evidence_url.host.lower().endswith("." + source.domain.lower()):
        raise HTTPException(status_code=422, detail="Permission evidence must come from the source's official domain.")
    now = datetime.now(timezone.utc)
    source.terms_url = str(payload.permission_evidence_url)
    source.terms_review_url = str(payload.permission_evidence_url)
    source.permission_status = "approved"
    source.approval_status = "approved"
    source.robots_reviewed_at = now if payload.robots_reviewed else source.robots_reviewed_at
    source.legal_review_notes = payload.review_notes
    source.health_status = "not_tested"
    _audit(db, admin, "source.approve", "source", source.id, request, {"permission_evidence_url": str(payload.permission_evidence_url)})
    db.commit()
    return _source_summary(source)


@router.patch("/sources/{source_id}")
def update_source(
    source_id: UUID,
    payload: SourceUpdateRequest,
    request: Request,
    admin: AdminUser = Depends(require_permission("sources.update")),
    db: Session = Depends(get_db),
):
    source = db.get(Source, source_id)
    if source is None:
        raise HTTPException(status_code=404, detail="Source not found.")
    updates = payload.model_dump(exclude_unset=True)
    for key, value in updates.items():
        if key == "is_enabled":
            if value:
                if source.approval_status != "approved" or source.permission_status != "approved":
                    raise HTTPException(status_code=409, detail="Only sources with approved terms can be enabled.")
                source.health_status = "scheduled"
            else:
                source.health_status = "paused"
        elif key == "notes":
            source.notes = value
        else:
            setattr(source, key, value)
    _audit(db, admin, "source.update", "source", source.id, request, updates)
    db.commit()
    return _source_summary(source)


@router.get("/organizations")
def list_organizations(
    status: str | None = None,
    admin: AdminUser = Depends(require_permission("organizations.read")),
    db: Session = Depends(get_db),
):
    query = select(Organization)
    if status:
        query = query.where(Organization.verification_status == status)
    rows = db.scalars(query.order_by(Organization.created_at.desc()).limit(200)).all()
    return {"items": [
        {"id": str(row.id), "name": row.name, "slug": row.slug, "domain": row.official_domain,
         "website_url": row.website_url, "country_code": row.country_code, "city": row.city,
         "verification_status": row.verification_status}
        for row in rows
    ]}


@router.post("/organizations/{organization_id}/review")
def review_organization(
    organization_id: UUID,
    payload: OrganizationReviewRequest,
    request: Request,
    admin: AdminUser = Depends(require_permission("organizations.update")),
    db: Session = Depends(get_db),
):
    organization = db.get(Organization, organization_id)
    if organization is None:
        raise HTTPException(status_code=404, detail="Organization not found.")
    organization.verification_status = payload.status
    db.add(OrganizationVerification(
        organization_id=organization.id, verification_type="admin_review",
        evidence_url=organization.website_url, status=payload.status,
        reviewer_id=admin.user_id, notes=payload.notes,
    ))
    _audit(db, admin, "organization.review", "organization", organization.id, request, {"status": payload.status, "notes": payload.notes})
    db.commit()
    return {"id": str(organization.id), "verification_status": organization.verification_status}


@router.get("/users")
def list_users(
    status: str | None = None,
    q: str | None = Query(default=None, max_length=180),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=30, ge=1, le=100),
    admin: AdminUser = Depends(require_permission("users.read")),
    db: Session = Depends(get_db),
):
    query = select(User)
    if status:
        query = query.where(User.account_status == status)
    if q:
        term = f"%{q.strip()}%"
        query = query.where((User.email.ilike(term)) | (User.full_name.ilike(term)))
    total = db.scalar(select(func.count()).select_from(query.subquery())) or 0
    rows = db.scalars(query.order_by(User.created_at.desc()).offset((page-1)*page_size).limit(page_size)).all()
    return {"items": [
        {"id": str(row.id), "full_name": row.full_name, "email": row.email,
         "account_status": row.account_status, "email_verified": row.email_verified_at is not None,
         "created_at": row.created_at.isoformat()}
        for row in rows
    ], "page": page, "page_size": page_size, "total": total}


@router.patch("/users/{user_id}/status")
def update_user_status(
    user_id: UUID,
    payload: UserStatusRequest,
    request: Request,
    admin: AdminUser = Depends(require_permission("users.update")),
    db: Session = Depends(get_db),
):
    user = db.get(User, user_id)
    if user is None:
        raise HTTPException(status_code=404, detail="User not found.")
    if user.id == admin.user_id and payload.status != "active":
        raise HTTPException(status_code=409, detail="You cannot suspend your own administrator account.")
    if payload.status == "active" and user.email_verified_at is None:
        raise HTTPException(status_code=409, detail="An email-unverified account cannot be activated by this action.")
    user.account_status = payload.status
    _audit(db, admin, "user.status_update", "user", user.id, request, {"status": payload.status, "reason": payload.reason})
    db.commit()
    return {"id": str(user.id), "account_status": user.account_status}


@router.get("/audit-logs")
def list_audit_logs(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=50, ge=1, le=100),
    admin: AdminUser = Depends(require_permission("audit.read")),
    db: Session = Depends(get_db),
):
    query = select(AuditLog)
    total = db.scalar(select(func.count()).select_from(query.subquery())) or 0
    rows = db.scalars(query.order_by(AuditLog.created_at.desc()).offset((page-1)*page_size).limit(page_size)).all()
    return {"items": [
        {"id": str(row.id), "actor_type": row.actor_type, "actor_id": str(row.actor_id) if row.actor_id else None,
         "action": row.action, "resource_type": row.resource_type, "resource_id": str(row.resource_id) if row.resource_id else None,
         "ip_address": row.ip_address, "metadata": row.metadata_json, "created_at": row.created_at.isoformat()}
        for row in rows
    ], "page": page, "page_size": page_size, "total": total}


@router.patch("/opportunities/{opportunity_id}")
def update_opportunity_draft(
    opportunity_id: UUID,
    payload: AdminOpportunityUpdate,
    request: Request,
    admin: AdminUser = Depends(require_permission("opportunities.update")),
    db: Session = Depends(get_db),
):
    row = db.get(Opportunity, opportunity_id)
    if row is None:
        raise HTTPException(status_code=404, detail="Opportunity not found.")
    if row.publication_status == "archived":
        raise HTTPException(status_code=409, detail="Archived opportunities must be restored through a separate review workflow.")
    updates = payload.model_dump(exclude_unset=True)
    if not updates:
        raise HTTPException(status_code=422, detail="Provide at least one field to update.")
    if "slug" in updates and updates["slug"] != row.slug:
        if db.scalar(select(Opportunity.id).where(Opportunity.slug == updates["slug"], Opportunity.id != row.id)):
            raise HTTPException(status_code=409, detail="Opportunity slug already exists.")
    if "country_code" in updates and updates["country_code"]:
        if db.get(Country, updates["country_code"].upper()) is None:
            raise HTTPException(status_code=422, detail="Country code is not in the country directory.")
    source = db.get(Source, row.source_id) if row.source_id else None
    for url_field in ("official_url", "original_source_url"):
        if url_field in updates and updates[url_field] is not None:
            parsed = updates[url_field]
            if parsed.scheme != "https":
                raise HTTPException(status_code=422, detail="Official source URLs must use HTTPS.")
            if source is None or parsed.host.lower() != source.domain.lower():
                raise HTTPException(status_code=422, detail=f"{url_field} must match the opportunity's approved source domain.")
            updates[url_field] = str(parsed)
    if "application_url" in updates and updates["application_url"] is not None:
        if updates["application_url"].scheme != "https":
            raise HTTPException(status_code=422, detail="Application URLs must use HTTPS.")
        updates["application_url"] = str(updates["application_url"])

    before = {
        key: (getattr(row, key).isoformat() if isinstance(getattr(row, key), datetime) else str(getattr(row, key)))
        for key in updates
    }
    for key, value in updates.items():
        if key == "country_code" and value:
            value = value.upper()
        elif key in {"application_fee_currency","salary_currency","stipend_currency","tuition_fee_currency"} and value:
            value = value.upper()
        setattr(row, key, value)

    # A material edit invalidates public status and evidence so the changed record
    # must be checked again before a human reviewer can publish it.
    row.publication_status = "pending_review"
    row.verification_status = "needs_recheck"
    row.last_verified_at = None
    row.last_checked_at = None
    row.published_at = None
    row.archived_at = None
    row.field_verification = {}
    row.quality_flags = list(set((row.quality_flags or []) + ["admin_edit_requires_reverification"]))
    row.update_history = (row.update_history or []) + [{
        "event": "admin_edit",
        "at": datetime.now(timezone.utc).isoformat(),
        "admin_user_id": str(admin.user_id),
        "changed_fields": sorted(updates.keys()),
        "previous_values": before,
    }]
    db.add(PublishingReview(
        opportunity_id=row.id,
        status="pending_review",
        reviewer_id=admin.user_id,
        decision=None,
        decision_reason="Material listing edit; source evidence must be reviewed again.",
    ))
    _audit(db, admin, "opportunity.update", "opportunity", row.id, request, {"changed_fields": sorted(updates.keys())})
    db.commit()
    return {"id": str(row.id), "publication_status": row.publication_status, "verification_status": row.verification_status, "changed_fields": sorted(updates.keys())}


@router.post("/opportunities/{opportunity_id}/archive")
def archive_opportunity(
    opportunity_id: UUID,
    request: Request,
    admin: AdminUser = Depends(require_permission("opportunities.archive")),
    db: Session = Depends(get_db),
):
    row = db.get(Opportunity, opportunity_id)
    if row is None:
        raise HTTPException(status_code=404, detail="Opportunity not found.")
    if row.publication_status == "archived":
        return {"id": str(row.id), "publication_status": "archived"}
    row.publication_status = "archived"
    row.status = "closed"
    row.archived_at = datetime.now(timezone.utc)
    row.update_history = (row.update_history or []) + [{
        "event": "admin_archive",
        "at": row.archived_at.isoformat(),
        "admin_user_id": str(admin.user_id),
    }]
    from .models import AgentTask
    db.add(AgentTask(
        agent_id="search-indexer",
        source_id=row.source_id,
        task_type="meili_delete",
        status="queued",
        input_payload={"opportunity_id": str(row.id)},
        created_by_admin_id=admin.id,
    ))
    _audit(db, admin, "opportunity.archive", "opportunity", row.id, request)
    db.commit()
    return {"id": str(row.id), "publication_status": row.publication_status}

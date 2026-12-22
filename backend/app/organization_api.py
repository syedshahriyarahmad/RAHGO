"""Organization registration and private listing submission APIs."""
from __future__ import annotations

import re
from datetime import datetime, timezone
from urllib.parse import urlsplit
from uuid import UUID, uuid4

from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy import select
from sqlalchemy.orm import Session

from .auth_api import get_current_user
from .database import get_db
from .models import AuditLog, Country, Opportunity, Organization, OrganizationUser, OrganizationVerification, PublishingReview, Source, User
from .organization_schemas import OrganizationCreate, OrganizationListingSubmission, OrganizationSummary

router = APIRouter(prefix="/api/v1/organizations", tags=["organizations"])


def _slug(value: str) -> str:
    token = re.sub(r"[^a-z0-9]+", "-", value.lower()).strip("-")
    return token[:200] or "organization"


def _https_host(value: str) -> str:
    parsed = urlsplit(str(value))
    if parsed.scheme != "https" or not parsed.hostname or parsed.username or parsed.password:
        raise HTTPException(status_code=422, detail="Official source URLs must use HTTPS without embedded credentials.")
    return parsed.hostname.lower()


def _membership(db: Session, organization_id: UUID, user_id: UUID):
    return db.scalar(select(OrganizationUser).where(
        OrganizationUser.organization_id == organization_id,
        OrganizationUser.user_id == user_id,
    ))


@router.post("", response_model=OrganizationSummary, status_code=201)
def register_organization(
    payload: OrganizationCreate,
    request: Request,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    country = payload.country_code.upper() if payload.country_code else None
    if country and db.get(Country, country) is None:
        raise HTTPException(status_code=422, detail="Country code is not in the country directory.")
    site_host = _https_host(payload.website_url)
    declared_domain = payload.official_domain.strip().lower().removeprefix("www.")
    if declared_domain != site_host.removeprefix("www."):
        raise HTTPException(status_code=422, detail="Official domain must match the submitted HTTPS website.")
    duplicate = db.scalar(select(Organization).where(Organization.official_domain == declared_domain))
    if duplicate is not None:
        raise HTTPException(status_code=409, detail="This organization domain is already registered or under review.")
    slug = _slug(payload.name) + "-" + uuid4().hex[:8]
    organization = Organization(
        name=payload.name.strip(),
        slug=slug,
        organization_type=payload.organization_type,
        country_code=country,
        city=payload.city,
        website_url=str(payload.website_url),
        official_domain=declared_domain,
        verification_status="pending",
    )
    db.add(organization)
    db.flush()
    db.add(OrganizationUser(organization_id=organization.id, user_id=user.id, role="owner"))
    db.add(OrganizationVerification(
        organization_id=organization.id,
        verification_type="official_domain",
        evidence_url=str(payload.website_url),
        status="pending_review",
        notes="Domain registration awaits independent administrator verification.",
    ))
    db.add(AuditLog(
        actor_type="user", actor_id=user.id, action="organization.register",
        resource_type="organization", resource_id=organization.id,
        ip_address=(request.client.host[:45] if request.client else None),
        metadata_json={"official_domain": declared_domain},
    ))
    db.commit()
    db.refresh(organization)
    return OrganizationSummary(
        id=organization.id, name=organization.name, slug=organization.slug,
        organization_type=organization.organization_type, country_code=organization.country_code,
        city=organization.city, website_url=organization.website_url,
        verification_status=organization.verification_status,
    )


@router.get("/me", response_model=list[OrganizationSummary])
def list_my_organizations(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    rows = db.execute(
        select(Organization, OrganizationUser)
        .join(OrganizationUser, Organization.id == OrganizationUser.organization_id)
        .where(OrganizationUser.user_id == user.id)
        .order_by(Organization.created_at.desc())
    ).all()
    return [
        OrganizationSummary(
            id=org.id, name=org.name, slug=org.slug,
            organization_type=org.organization_type, country_code=org.country_code,
            city=org.city, website_url=org.website_url, verification_status=org.verification_status,
        )
        for org, _ in rows
    ]


@router.post("/{organization_id}/listings", status_code=202)
def submit_organization_listing(
    organization_id: UUID,
    payload: OrganizationListingSubmission,
    request: Request,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    membership = _membership(db, organization_id, user.id)
    if membership is None:
        raise HTTPException(status_code=404, detail="Organization not found.")
    organization = db.get(Organization, organization_id)
    source_url = str(payload.official_url)
    host = _https_host(source_url)
    official_domain = (organization.official_domain or "").lower().removeprefix("www.")
    if host.removeprefix("www.") != official_domain and not host.endswith("." + official_domain):
        raise HTTPException(status_code=422, detail="The official listing URL must be on the verified organization domain or its subdomain.")
    country = payload.country_code.upper() if payload.country_code else organization.country_code
    if country and db.get(Country, country) is None:
        raise HTTPException(status_code=422, detail="Country code is not in the country directory.")

    source = db.scalar(select(Source).where(Source.canonical_url == source_url))
    if source is None:
        source = Source(
            name=organization.name + " submission",
            canonical_url=source_url,
            domain=host,
            source_type="organization_submission",
            collection_method="manual",
            category_coverage=[payload.kind],
            permission_status="not_reviewed",
            approval_status="pending_review",
            health_status="not_tested",
            notes="Organization-submitted source. Verify organization domain, listing authenticity and collection rights before approval.",
        )
        db.add(source)
        db.flush()

    slug = _slug(payload.title) + "-" + uuid4().hex[:10]
    deadline = None
    if payload.deadline:
        try:
            parsed = datetime.fromisoformat(payload.deadline.replace("Z", "+00:00"))
            if parsed.tzinfo is None:
                raise ValueError
            deadline = parsed
        except ValueError as exc:
            raise HTTPException(status_code=422, detail="Deadline must be ISO 8601 and include its time zone.") from exc

    opportunity = Opportunity(
        title=payload.title.strip(),
        provider_name=organization.name,
        slug=slug,
        kind=payload.kind,
        subcategory=payload.subcategory,
        provider_organization_id=organization.id,
        country_code=country,
        city=payload.city,
        description=payload.description,
        funding_type=payload.funding_type,
        duration_text=payload.duration_text,
        employment_type=payload.employment_type,
        work_arrangement=payload.work_arrangement,
        deadline=deadline,
        deadline_timezone=payload.deadline_timezone,
        official_url=source_url,
        application_url=str(payload.application_url) if payload.application_url else None,
        original_source_url=source_url,
        source_id=source.id,
        source_type="organization_submission",
        status="open",
        verification_status="unverified",
        publication_status="pending_review",
        quality_flags=["organization_submitted", "requires_admin_verification"],
    )
    db.add(opportunity)
    db.flush()
    db.add(PublishingReview(
        opportunity_id=opportunity.id,
        status="pending_review",
        decision=None,
        decision_reason="Organization submission; requires independent verification and authorized human review.",
    ))
    db.add(AuditLog(
        actor_type="user", actor_id=user.id, action="organization.listing_submit",
        resource_type="opportunity", resource_id=opportunity.id,
        ip_address=(request.client.host[:45] if request.client else None),
        metadata_json={"organization_id": str(organization.id), "source_id": str(source.id), "notes_for_admin": payload.notes_for_admin},
    ))
    db.commit()
    return {
        "message": "Listing submitted for administrator review. It is not public.",
        "opportunity_id": str(opportunity.id),
        "publication_status": opportunity.publication_status,
        "verification_status": opportunity.verification_status,
    }

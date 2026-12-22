"""Opportunity engagement: comparison, similar listings, reports and notifications."""
from __future__ import annotations

from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import select
from sqlalchemy.orm import Session

from .auth_api import get_current_user
from .database import get_db
from .models import Notification, Opportunity, OpportunityReport, User
from .schemas import PublicOpportunity
from .engagement_schemas import OpportunityReportCreate

router = APIRouter(prefix="/api/v1", tags=["engagement"])


def _published(db: Session, identifier: UUID) -> Opportunity:
    row = db.get(Opportunity, identifier)
    if row is None or row.publication_status != "published" or row.archived_at is not None:
        raise HTTPException(status_code=404, detail="Published opportunity not found.")
    return row


@router.get("/compare")
def compare_opportunities(
    ids: list[UUID] = Query(min_length=2, max_length=3),
    db: Session = Depends(get_db),
):
    if len(set(ids)) != len(ids):
        raise HTTPException(status_code=422, detail="Choose different opportunities for comparison.")
    rows = [_published(db, identifier) for identifier in ids]
    fields = [
        "title", "provider_name", "kind", "subcategory", "country_code", "degree_level",
        "field_of_study", "eligible_nationalities", "funding_type", "tuition_coverage",
        "tuition_fee_amount", "tuition_fee_currency", "application_fee_status",
        "application_fee_amount", "application_fee_currency", "compensation_status",
        "salary_amount", "salary_currency", "stipend_amount", "stipend_currency",
        "duration_text", "opening_date", "deadline", "ielts_requirement",
        "ielts_not_required", "toefl_requirement", "entrance_exam",
        "entrance_exam_required", "english_taught", "visa_sponsorship",
        "verification_status", "official_url",
    ]
    return {
        "items": [
            {field: getattr(row, field) for field in fields} | {"id": str(row.id), "slug": row.slug}
            for row in rows
        ]
    }


@router.get("/opportunities/{opportunity_id}/similar")
def similar_opportunities(
    opportunity_id: UUID,
    limit: int = Query(default=6, ge=1, le=20),
    db: Session = Depends(get_db),
):
    source = _published(db, opportunity_id)
    query = select(Opportunity).where(
        Opportunity.id != source.id,
        Opportunity.publication_status == "published",
        Opportunity.archived_at.is_(None),
        Opportunity.kind == source.kind,
    )
    if source.country_code:
        query = query.where(Opportunity.country_code == source.country_code)
    rows = db.scalars(query.order_by(Opportunity.deadline.asc().nullslast(), Opportunity.created_at.desc()).limit(limit)).all()
    return {"items": [PublicOpportunity.model_validate(row) for row in rows]}


@router.post("/opportunities/{opportunity_id}/report", status_code=201)
def report_opportunity(
    opportunity_id: UUID,
    payload: OpportunityReportCreate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    opportunity = _published(db, opportunity_id)
    existing = db.scalar(select(OpportunityReport.id).where(
        OpportunityReport.user_id == user.id,
        OpportunityReport.opportunity_id == opportunity.id,
        OpportunityReport.status == "open",
    ))
    if existing:
        raise HTTPException(status_code=409, detail="You already have an open report for this listing.")
    record = OpportunityReport(
        opportunity_id=opportunity.id,
        user_id=user.id,
        report_type=payload.report_type,
        description=payload.description,
        status="open",
    )
    db.add(record)
    db.commit()
    db.refresh(record)
    return {"id": str(record.id), "status": record.status, "message": "Report submitted for administrator review."}


@router.get("/notifications")
def list_notifications(
    unread_only: bool = False,
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=30, ge=1, le=100),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    query = select(Notification).where(Notification.user_id == user.id)
    if unread_only:
        query = query.where(Notification.read_at.is_(None))
    rows = db.scalars(query.order_by(Notification.created_at.desc()).offset((page-1)*page_size).limit(page_size)).all()
    return {"items": [
        {"id": str(row.id), "type": row.notification_type, "title": row.title,
         "body": row.body, "data": row.data, "read_at": row.read_at.isoformat() if row.read_at else None,
         "created_at": row.created_at.isoformat()}
        for row in rows
    ]}


@router.post("/notifications/{notification_id}/read")
def mark_notification_read(
    notification_id: UUID,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    row = db.scalar(select(Notification).where(Notification.id == notification_id, Notification.user_id == user.id))
    if row is None:
        raise HTTPException(status_code=404, detail="Notification not found.")
    from datetime import datetime, timezone
    row.read_at = datetime.now(timezone.utc)
    db.commit()
    return {"id": str(row.id), "read": True}

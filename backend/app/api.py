from __future__ import annotations

from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import and_, func, or_, select
from sqlalchemy.orm import Session

from .database import get_db
from .models import Country, Opportunity, University
from .schemas import (
    CountryPage, OpportunityPage, PublicCountry, PublicOpportunity,
    PublicUniversity, SearchFilters, UniversityPage,
)

router = APIRouter(prefix="/api/v1", tags=["public-data"])


def _public_opportunities(db: Session, filters: SearchFilters):
    query = select(Opportunity).where(
        Opportunity.publication_status == "published",
        Opportunity.archived_at.is_(None),
    )
    if filters.q:
        term = f"%{filters.q.strip()}%"
        query = query.where(or_(Opportunity.title.ilike(term), Opportunity.description.ilike(term), Opportunity.subcategory.ilike(term)))
    if filters.kind:
        query = query.where(Opportunity.kind == filters.kind)
    if filters.country:
        query = query.where(Opportunity.country_code == filters.country.upper())
    if filters.city:
        query = query.where(Opportunity.city.ilike(f"%{filters.city.strip()}%"))
    if filters.degree_level:
        query = query.where(Opportunity.degree_level.ilike(f"%{filters.degree_level.strip()}%"))
    if filters.field:
        query = query.where(Opportunity.field_of_study.is_not(None))
        query = query.where(func.lower(func.cast(Opportunity.field_of_study, type_=__import__("sqlalchemy").String)).contains(filters.field.lower()))
    if filters.funding_type:
        query = query.where(Opportunity.funding_type.ilike(f"%{filters.funding_type.strip()}%"))
    if filters.employment_type:
        query = query.where(Opportunity.employment_type == filters.employment_type)
    if filters.work_arrangement:
        query = query.where(Opportunity.work_arrangement == filters.work_arrangement)
    if filters.visa_sponsorship is not None:
        query = query.where(Opportunity.visa_sponsorship.is_(filters.visa_sponsorship))
    if filters.paid is True:
        query = query.where(or_(Opportunity.salary_amount.is_not(None), Opportunity.stipend_amount.is_not(None), Opportunity.application_fee_amount > 0))
    if filters.paid is False:
        query = query.where(and_(Opportunity.salary_amount.is_(None), Opportunity.stipend_amount.is_(None), Opportunity.application_fee_amount.is_(None)))
    if filters.free_application is True:
        query = query.where(or_(Opportunity.application_fee_amount == 0, Opportunity.application_fee_amount.is_(None)))
    now = datetime.now(timezone.utc)
    if filters.open_now is True:
        query = query.where(or_(Opportunity.deadline.is_(None), Opportunity.deadline >= now))
        query = query.where(Opportunity.status == "open")
    if filters.closing_soon_days:
        query = query.where(Opportunity.deadline.between(now, now + timedelta(days=filters.closing_soon_days)))
    return query


@router.get("/opportunities", response_model=OpportunityPage)
def list_opportunities(
    q: str | None = Query(default=None, max_length=180),
    kind: str | None = None,
    country: str | None = Query(default=None, min_length=2, max_length=2),
    city: str | None = None,
    degree_level: str | None = None,
    field: str | None = None,
    funding_type: str | None = None,
    employment_type: str | None = None,
    work_arrangement: str | None = None,
    visa_sponsorship: bool | None = None,
    paid: bool | None = None,
    free_application: bool | None = None,
    open_now: bool | None = None,
    closing_soon_days: int | None = Query(default=None, ge=1, le=90),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    db: Session = Depends(get_db),
):
    filters = SearchFilters(
        q=q, kind=kind, country=country, city=city, degree_level=degree_level,
        field=field, funding_type=funding_type, employment_type=employment_type,
        work_arrangement=work_arrangement, visa_sponsorship=visa_sponsorship,
        paid=paid, free_application=free_application, open_now=open_now,
        closing_soon_days=closing_soon_days,
    )
    base = _public_opportunities(db, filters)
    total = db.scalar(select(func.count()).select_from(base.subquery())) or 0
    records = db.scalars(
        base.order_by(Opportunity.deadline.asc().nullslast(), Opportunity.created_at.desc())
        .offset((page - 1) * page_size).limit(page_size)
    ).all()
    return OpportunityPage(items=[PublicOpportunity.model_validate(row) for row in records], page=page, page_size=page_size, total=total)


@router.get("/opportunities/{slug}", response_model=PublicOpportunity)
def get_opportunity(slug: str, db: Session = Depends(get_db)):
    row = db.scalar(select(Opportunity).where(
        Opportunity.slug == slug,
        Opportunity.publication_status == "published",
        Opportunity.archived_at.is_(None),
    ))
    if row is None:
        raise HTTPException(status_code=404, detail="Published opportunity not found.")
    return PublicOpportunity.model_validate(row)


@router.get("/universities", response_model=UniversityPage)
def list_universities(
    q: str | None = Query(default=None, max_length=180),
    country: str | None = Query(default=None, min_length=2, max_length=2),
    city: str | None = None,
    university_type: str | None = None,
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    db: Session = Depends(get_db),
):
    query = select(University)
    if q:
        query = query.where(University.name.ilike(f"%{q.strip()}%"))
    if country:
        query = query.where(University.country_code == country.upper())
    if city:
        query = query.where(University.city.ilike(f"%{city.strip()}%"))
    if university_type:
        query = query.where(University.university_type.ilike(f"%{university_type.strip()}%"))
    total = db.scalar(select(func.count()).select_from(query.subquery())) or 0
    rows = db.scalars(query.order_by(University.name).offset((page - 1) * page_size).limit(page_size)).all()
    return UniversityPage(items=[PublicUniversity.model_validate(row) for row in rows], page=page, page_size=page_size, total=total)


@router.get("/countries", response_model=CountryPage)
def list_countries(
    region: str | None = None,
    q: str | None = Query(default=None, max_length=120),
    db: Session = Depends(get_db),
):
    query = select(Country)
    if region:
        query = query.where(Country.region.ilike(region))
    if q:
        query = query.where(Country.name.ilike(f"%{q.strip()}%"))
    rows = db.scalars(query.order_by(Country.name)).all()
    return CountryPage(items=[PublicCountry.model_validate(row) for row in rows], total=len(rows))


@router.get("/search", response_model=OpportunityPage)
def universal_search(
    q: str = Query(min_length=1, max_length=180),
    kind: str | None = None,
    country: str | None = None,
    funding_type: str | None = None,
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    db: Session = Depends(get_db),
):
    return list_opportunities(
        q=q, kind=kind, country=country, funding_type=funding_type,
        page=page, page_size=page_size, db=db,
    )

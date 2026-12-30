from __future__ import annotations
from collections.abc import Mapping
from datetime import datetime, timedelta, timezone
from typing import Any
from uuid import UUID
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import String, and_, cast, func, or_, select, text
from sqlalchemy.orm import Session
from .database import get_db
from .auth_api import get_current_user
from .integrations.search_index import MeiliSearchAdapter, SearchIndexError, SearchIndexNotConfigured, hydrate_public_results
from .models import Country, Opportunity, Source, StudyProgramme, University, User
from .schemas import CountryPage, OpportunityPage, ProgrammePage, PublicCountry, PublicOpportunity, PublicProgramme, PublicUniversity, SearchFilters, UniversityPage

router = APIRouter(prefix="/api/v1", tags=["public-data"])



def _meili_page(db: Session, filters: SearchFilters, page: int, page_size: int):
    """Use the public search index when configured; always hydrate from PostgreSQL."""
    adapter = MeiliSearchAdapter()
    if not adapter.configured:
        return None

    def quoted(value: str) -> str:
        safe = value.replace("\\\\", "\\\\\\\\").replace('"', '\\"')
        return '"' + safe + '"'

    clauses: list[str] = []
    if filters.kind: clauses.append("kind = " + quoted(filters.kind))
    if filters.country: clauses.append("country_code = " + quoted(filters.country.upper()))
    if filters.city: clauses.append("city = " + quoted(filters.city))
    if filters.degree_level: clauses.append("degree_level = " + quoted(filters.degree_level))
    if filters.funding_type: clauses.append("funding_type = " + quoted(filters.funding_type))
    if filters.employment_type: clauses.append("employment_type = " + quoted(filters.employment_type))
    if filters.work_arrangement: clauses.append("work_arrangement = " + quoted(filters.work_arrangement))
    if filters.visa_sponsorship is not None: clauses.append("visa_sponsorship = " + str(filters.visa_sponsorship).lower())
    if filters.paid is not None: clauses.append("compensation_status = " + quoted("paid" if filters.paid else "unpaid"))
    if filters.free_application: clauses.append('application_fee_status = "free"')
    if filters.paid_application: clauses.append('application_fee_status = "paid"')
    if filters.no_ielts: clauses.append("ielts_not_required = true")
    if filters.no_entrance_exam: clauses.append("entrance_exam_required = false")
    if filters.english_taught: clauses.append("english_taught = true")
    if filters.tuition_free: clauses.append('tuition_status = "free"')
    if filters.exclude_country: clauses.append("country_code != " + quoted(filters.exclude_country.upper()))
    try:
        result = adapter.search_public(filters.q or "", filters=clauses, page=page, page_size=page_size)
    except (SearchIndexError, SearchIndexNotConfigured):
        return None
    records = hydrate_public_results(db, result["ids"])
    return OpportunityPage(
        items=[_public_catalogue_opportunity(row) for row in records],
        page=page,
        page_size=page_size,
        total=result["total"],
    )


def _catalogue_public_query(filters: SearchFilters) -> tuple[str, dict[str, Any]]:
    """Build a parameterized query against the database's approved+verified public view."""
    unsupported = {
        "degree_level": filters.degree_level,
        "field": filters.field,
        "funding_type": filters.funding_type,
        "employment_type": filters.employment_type,
        "work_arrangement": filters.work_arrangement,
        "visa_sponsorship": filters.visa_sponsorship,
        "paid": filters.paid,
        "free_application": filters.free_application,
        "paid_application": filters.paid_application,
        "no_ielts": filters.no_ielts,
        "no_entrance_exam": filters.no_entrance_exam,
        "english_taught": filters.english_taught,
        "tuition_free": filters.tuition_free,
    }
    requested = [
        name for name, value in unsupported.items()
        if value is not None and (name in {"visa_sponsorship", "paid"} or (value is not False and value != ""))
    ]
    if requested:
        raise HTTPException(
            status_code=422,
            detail={"message": "These filters are not yet supported by the verified public catalogue.", "filters": requested},
        )

    clauses = [
        "official_url IS NOT NULL",
        "trim(official_url) <> ''",
        "source_url IS NOT NULL",
        "trim(source_url) <> ''",
    ]
    params: dict[str, Any] = {}
    if filters.q:
        clauses.append(
            "(lower(title) LIKE lower(:q) OR lower(provider_name) LIKE lower(:q))"
        )
        params["q"] = "%" + filters.q.strip() + "%"
    if filters.kind:
        clauses.append("lower(kind) = :kind")
        params["kind"] = filters.kind.strip().lower()
    if filters.country:
        clauses.append("upper(country_code) = :country")
        params["country"] = filters.country.upper()
    if filters.city:
        clauses.append("lower(location_text) LIKE lower(:city)")
        params["city"] = "%" + filters.city.strip() + "%"
    if filters.exclude_country:
        clauses.append("upper(country_code) <> :exclude_country")
        params["exclude_country"] = filters.exclude_country.upper()
    now = datetime.now(timezone.utc)
    if filters.open_now is True:
        clauses.append("(deadline IS NULL OR deadline >= :now)")
        params["now"] = now
    if filters.closing_soon_days:
        clauses.append("deadline BETWEEN :now AND :closing_at")
        params["now"] = now
        params["closing_at"] = now + timedelta(days=filters.closing_soon_days)
    return " AND ".join(clauses), params


def _public_catalogue_opportunity(row: Any) -> PublicOpportunity:
    """Return only safe preview fields from a public opportunity listing."""
    names = (
        "id", "title", "slug", "kind", "provider_name", "country_code",
        "location_text", "description", "deadline", "deadline_timezone",
        "official_url", "original_source_url", "source_url",
        "last_checked_at", "verification_status",
    )
    data = row._mapping if hasattr(row, "_mapping") else row if isinstance(row, Mapping) else {
        name: getattr(row, name, None) for name in names
    }
    description = data.get("description")
    source_url = data.get("source_url") or data.get("original_source_url")
    return PublicOpportunity.model_validate({
        "id": data["id"],
        "title": data["title"],
        "slug": data["slug"],
        "kind": data["kind"],
        "provider_name": data.get("provider_name"),
        "country_code": str(data["country_code"]).strip() if data.get("country_code") else None,
        "location_text": data.get("location_text"),
        "description": description[:240] if isinstance(description, str) else None,
        "deadline": data.get("deadline"),
        "deadline_timezone": data.get("deadline_timezone"),
        "application_fee_status": "unknown",
        "compensation_status": "unknown",
        "official_url": data["official_url"],
        "original_source_url": source_url,
        "last_checked_at": data.get("last_checked_at"),
        "verification_status": data["verification_status"],
    })


def _page_opportunities(db: Session, filters: SearchFilters, page: int, page_size: int):
    where_sql, params = _catalogue_public_query(filters)
    total = db.execute(
        text("SELECT count(*) FROM catalog_public_discovery WHERE " + where_sql),
        params,
    ).scalar_one()
    rows = db.execute(
        text(
            "SELECT id, slug, title, kind, provider_name, country_code, location_text, description, eligibility_summary, benefits, "
            "deadline, deadline_timezone, official_url, source_url, last_checked_at, verification_status, required_documents, application_url, last_verified_at "
            "FROM catalog_public_discovery WHERE " + where_sql +
            " ORDER BY deadline ASC NULLS LAST, discovered_at DESC "
            "OFFSET :offset LIMIT :limit"
        ),
        {**params, "offset": (page - 1) * page_size, "limit": page_size},
    ).mappings().all()
    return OpportunityPage(
        items=[_public_catalogue_opportunity(row) for row in rows],
        page=page,
        page_size=page_size,
        total=total,
    )

@router.get("/opportunities", response_model=OpportunityPage)
def list_opportunities(
    q: str | None = Query(default=None, max_length=180), kind: str | None = None,
    country: str | None = Query(default=None, min_length=2, max_length=2),
    city: str | None = None, degree_level: str | None = None, field: str | None = None,
    funding_type: str | None = None, employment_type: str | None = None,
    work_arrangement: str | None = None, visa_sponsorship: bool | None = None,
    paid: bool | None = None, free_application: bool | None = None, paid_application: bool | None = None, no_ielts: bool | None = None, no_entrance_exam: bool | None = None, english_taught: bool | None = None, tuition_free: bool | None = None, exclude_country: str | None = None, open_now: bool | None = None,
    closing_soon_days: int | None = Query(default=None, ge=1, le=90),
    page: int = Query(default=1, ge=1), page_size: int = Query(default=20, ge=1, le=100),
    db: Session = Depends(get_db)
):
    filters = SearchFilters(q=q,kind=kind,country=country,city=city,degree_level=degree_level,field=field,funding_type=funding_type,employment_type=employment_type,work_arrangement=work_arrangement,visa_sponsorship=visa_sponsorship,paid=paid,free_application=free_application,paid_application=paid_application,no_ielts=no_ielts,no_entrance_exam=no_entrance_exam,english_taught=english_taught,tuition_free=tuition_free,exclude_country=exclude_country,open_now=open_now,closing_soon_days=closing_soon_days)
    return _page_opportunities(db, filters, page, page_size)

@router.get("/opportunities/{slug}", response_model=PublicOpportunity)
def get_opportunity(
    slug: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    # Full eligibility and application data are available only to an active,
    # verified account. Public discovery remains limited to preview fields.
    now = datetime.now(timezone.utc)
    row = db.scalar(
        select(Opportunity)
        .join(Source, Source.id == Opportunity.source_id)
        .where(
            Opportunity.slug == slug,
            Opportunity.publication_status == "published",
            Opportunity.verification_status == "verified",
            Opportunity.archived_at.is_(None),
            or_(Opportunity.deadline.is_(None), Opportunity.deadline >= now),
            Opportunity.official_url.is_not(None),
            func.trim(Opportunity.official_url) != "",
            Opportunity.original_source_url.is_not(None),
            func.trim(Opportunity.original_source_url) != "",
            Source.approval_status == "approved",
            Source.permission_status == "approved",
        )
    )
    if row is None:
        raise HTTPException(status_code=404, detail="Verified public opportunity not found.")
    return PublicOpportunity.model_validate(row)

@router.get("/universities", response_model=UniversityPage)
def list_universities(q: str | None = Query(default=None,max_length=180), country: str | None = Query(default=None,min_length=2,max_length=2), city: str | None = None, university_type: str | None = None, page: int = Query(default=1,ge=1), page_size: int = Query(default=20,ge=1,le=100), db: Session = Depends(get_db)):
    query = select(University).where(University.publication_status == "published", University.verified_status == "verified")
    if q: query = query.where(University.name.ilike(f"%{q.strip()}%"))
    if country: query = query.where(University.country_code==country.upper())
    if city: query = query.where(University.city.ilike(f"%{city.strip()}%"))
    if university_type: query = query.where(University.university_type.ilike(f"%{university_type.strip()}%"))
    total = db.scalar(select(func.count()).select_from(query.subquery())) or 0
    rows = db.scalars(query.order_by(University.name).offset((page-1)*page_size).limit(page_size)).all()
    return UniversityPage(items=[PublicUniversity.model_validate(row) for row in rows],page=page,page_size=page_size,total=total)

@router.get("/universities/{slug}", response_model=PublicUniversity)
def get_university(slug: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    row = db.scalar(select(University).where(University.slug==slug, University.publication_status=="published", University.verified_status=="verified"))
    if row is None: raise HTTPException(status_code=404,detail="University not found.")
    return PublicUniversity.model_validate(row)

@router.get("/programmes", response_model=ProgrammePage)
def list_programmes(q: str | None = Query(default=None,max_length=180), university_id: UUID | None = None, country: str | None = Query(default=None,min_length=2,max_length=2), degree_level: str | None = None, field: str | None = None, free_application: bool | None = None, paid_application: bool | None = None, tuition_free: bool | None = None, no_ielts: bool | None = None, no_entrance_exam: bool | None = None, english_taught: bool | None = None, low_tuition_max: str | None = None, low_tuition_currency: str | None = None, page: int = Query(default=1,ge=1), page_size: int = Query(default=20,ge=1,le=100), user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    query = select(StudyProgramme).join(University,StudyProgramme.university_id==University.id).where(StudyProgramme.status=="published", University.publication_status=="published", University.verified_status=="verified")
    if q: query = query.where(StudyProgramme.name.ilike(f"%{q.strip()}%"))
    if university_id: query = query.where(StudyProgramme.university_id==university_id)
    if country: query = query.where(University.country_code==country.upper())
    if degree_level: query = query.where(StudyProgramme.degree_level.ilike(f"%{degree_level.strip()}%"))
    if field: query = query.where(StudyProgramme.field_of_study.ilike(f"%{field.strip()}%"))
    if free_application is True: query = query.where(or_(StudyProgramme.application_fee==0,StudyProgramme.application_fee_waived.is_(True),StudyProgramme.application_fee_status=="free"))
    if paid_application is True: query = query.where(or_(StudyProgramme.application_fee>0,StudyProgramme.application_fee_status=="paid"))
    if tuition_free is True: query = query.where(or_(StudyProgramme.annual_tuition==0,StudyProgramme.tuition_per_semester==0,StudyProgramme.tuition_status=="free",StudyProgramme.tuition_status=="waived"))
    if no_ielts is True: query = query.where(StudyProgramme.ielts_not_required.is_(True),StudyProgramme.ielts_evidence_url.is_not(None))
    if no_entrance_exam is True: query = query.where(StudyProgramme.entrance_exam_required.is_(False),StudyProgramme.entrance_exam_evidence_url.is_not(None))
    if english_taught is True: query = query.where(StudyProgramme.english_taught.is_(True))
    if low_tuition_max is not None:
        from decimal import Decimal, InvalidOperation
        try: ceiling = Decimal(low_tuition_max)
        except InvalidOperation: raise HTTPException(status_code=422,detail="low_tuition_max must be a valid number.")
        query = query.where(StudyProgramme.annual_tuition <= ceiling)
    if low_tuition_currency: query = query.where(StudyProgramme.tuition_currency == low_tuition_currency.upper())
    total = db.scalar(select(func.count()).select_from(query.subquery())) or 0
    rows = db.scalars(query.order_by(StudyProgramme.deadline.asc().nullslast(),StudyProgramme.name).offset((page-1)*page_size).limit(page_size)).all()
    return ProgrammePage(items=[PublicProgramme.model_validate(row) for row in rows],page=page,page_size=page_size,total=total)

@router.get("/countries", response_model=CountryPage)
def list_countries(region: str | None = None, code: str | None = Query(default=None,min_length=2,max_length=2), q: str | None = Query(default=None,max_length=120), db: Session = Depends(get_db)):
    query = select(Country)
    if region: query = query.where(Country.region.ilike(region))
    if code: query = query.where(Country.country_code == code.upper())
    if q: query = query.where(Country.name.ilike(f"%{q.strip()}%"))
    rows = db.scalars(query.order_by(Country.name)).all()
    return CountryPage(items=[PublicCountry.model_validate(row) for row in rows],total=len(rows))

@router.get("/search", response_model=OpportunityPage)
def universal_search(q: str = Query(min_length=1,max_length=180), kind: str | None = None, country: str | None = None, funding_type: str | None = None, page: int = Query(default=1,ge=1), page_size: int = Query(default=20,ge=1,le=100), db: Session = Depends(get_db)):
    filters = SearchFilters(q=q,kind=kind,country=country,funding_type=funding_type)
    indexed = _meili_page(db,filters,page,page_size)
    return indexed if indexed is not None else _page_opportunities(db,filters,page,page_size)

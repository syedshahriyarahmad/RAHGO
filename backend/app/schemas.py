from __future__ import annotations

from datetime import datetime
from decimal import Decimal
from typing import Any
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, HttpUrl


class PublicOpportunity(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    title: str
    slug: str
    kind: str
    subcategory: str | None = None
    country_code: str | None = None
    city: str | None = None
    description: str | None = None
    degree_level: str | None = None
    field_of_study: list[str] | None = None
    eligible_nationalities: list[str] | None = None
    benefits: list[str] | None = None
    funding_type: str | None = None
    tuition_fee_amount: Decimal | None = None
    tuition_fee_currency: str | None = None
    application_fee_amount: Decimal | None = None
    application_fee_currency: str | None = None
    salary_amount: Decimal | None = None
    salary_currency: str | None = None
    stipend_amount: Decimal | None = None
    stipend_currency: str | None = None
    amount_frequency: str | None = None
    duration_text: str | None = None
    employment_type: str | None = None
    work_arrangement: str | None = None
    visa_sponsorship: bool | None = None
    opening_date: datetime | None = None
    deadline: datetime | None = None
    deadline_timezone: str | None = None
    official_url: str
    application_url: str | None = None
    original_source_url: str
    last_checked_at: datetime | None = None
    last_verified_at: datetime | None = None
    verification_status: str


class OpportunityPage(BaseModel):
    items: list[PublicOpportunity]
    page: int
    page_size: int
    total: int


class PublicUniversity(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    name: str
    slug: str
    country_code: str
    city: str | None = None
    university_type: str | None = None
    official_url: str | None = None
    admissions_url: str | None = None
    logo_url: str | None = None
    international_student_url: str | None = None
    verified_status: str


class UniversityPage(BaseModel):
    items: list[PublicUniversity]
    page: int
    page_size: int
    total: int


class PublicCountry(BaseModel):
    country_code: str
    name: str
    region: str | None = None
    official_education_url: str | None = None
    official_jobs_url: str | None = None


class CountryPage(BaseModel):
    items: list[PublicCountry]
    total: int


class SearchFilters(BaseModel):
    q: str | None = Field(default=None, max_length=180)
    kind: str | None = None
    country: str | None = None
    city: str | None = None
    degree_level: str | None = None
    field: str | None = None
    funding_type: str | None = None
    employment_type: str | None = None
    work_arrangement: str | None = None
    visa_sponsorship: bool | None = None
    paid: bool | None = None
    free_application: bool | None = None
    open_now: bool | None = None
    closing_soon_days: int | None = Field(default=None, ge=1, le=90)

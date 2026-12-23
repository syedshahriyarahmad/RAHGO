from datetime import datetime
from decimal import Decimal
from typing import Any
from uuid import UUID
from pydantic import AnyHttpUrl, BaseModel, Field


class AdminOpportunityCreate(BaseModel):
    title: str = Field(min_length=4, max_length=320)
    provider_name: str = Field(min_length=2, max_length=240)
    slug: str = Field(min_length=4, max_length=360, pattern="^[a-z0-9]+(?:-[a-z0-9]+)*$")
    kind: str = Field(pattern="^(scholarship|admission|job|internship|fellowship|grant|research|competition|conference|volunteering|course|exchange|other)$")
    source_id: UUID
    official_url: AnyHttpUrl
    original_source_url: AnyHttpUrl
    application_url: AnyHttpUrl | None = None
    description: str | None = Field(default=None, max_length=20000)
    subcategory: str | None = Field(default=None, max_length=140)
    country_code: str | None = Field(default=None, min_length=2, max_length=2)
    city: str | None = Field(default=None, max_length=140)
    degree_level: str | None = Field(default=None, max_length=90)
    field_of_study: list[str] | None = None
    eligible_nationalities: list[str] | None = None
    funding_type: str | None = Field(default=None, max_length=80)
    tuition_coverage: str | None = Field(default=None, max_length=180)
    application_fee_status: str = "unknown"
    application_fee_amount: Decimal | None = None
    application_fee_currency: str | None = Field(default=None, min_length=3, max_length=3)
    compensation_status: str = "unknown"
    salary_amount: Decimal | None = None
    salary_currency: str | None = Field(default=None, min_length=3, max_length=3)
    stipend_amount: Decimal | None = None
    stipend_currency: str | None = Field(default=None, min_length=3, max_length=3)
    tuition_fee_amount: Decimal | None = None
    tuition_fee_currency: str | None = Field(default=None, min_length=3, max_length=3)
    tuition_status: str = "unknown"
    duration_text: str | None = Field(default=None, max_length=140)
    opening_date: datetime | None = None
    deadline: datetime | None = None
    deadline_timezone: str | None = Field(default=None, max_length=80)
    visa_sponsorship: bool | None = None
    ielts_requirement: str | None = None
    ielts_not_required: bool | None = None
    toefl_requirement: str | None = None
    alternative_english_proof: str | None = None
    entrance_exam: str | None = None
    entrance_exam_required: bool | None = None
    english_taught: bool | None = None
    benefits: list[str] | None = None
    required_documents: list[str] | None = None
    maximum_age: int | None = Field(default=None, ge=1, le=120)
    minimum_gpa: str | None = Field(default=None, max_length=60)
    minimum_percentage: Decimal | None = Field(default=None, ge=0, le=100)
    evidence: dict[str, str] = Field(default_factory=dict)


class AdminRejectRequest(BaseModel):
    reason: str = Field(min_length=5, max_length=3000)


class SourceCreateRequest(BaseModel):
    name: str = Field(min_length=2, max_length=240)
    canonical_url: AnyHttpUrl
    source_type: str = Field(min_length=3, max_length=50)
    collection_method: str = Field(pattern="^(manual|rss|api|crawl|partner_feed|dataset)$")
    category_coverage: list[str] = Field(default_factory=list)
    rss_feed_url: AnyHttpUrl | None = None
    api_endpoint: AnyHttpUrl | None = None
    notes: str | None = Field(default=None, max_length=3000)


class SourceApprovalRequest(BaseModel):
    permission_evidence_url: AnyHttpUrl
    review_notes: str = Field(min_length=10, max_length=3000)
    robots_reviewed: bool = False


class SourceUpdateRequest(BaseModel):
    is_enabled: bool | None = None
    schedule_cron: str | None = Field(default=None, max_length=100)
    rate_limit_per_hour: int | None = Field(default=None, ge=1, le=10000)
    notes: str | None = Field(default=None, max_length=3000)


class UserStatusRequest(BaseModel):
    status: str = Field(pattern="^(active|suspended|disabled)$")
    reason: str = Field(min_length=5, max_length=2000)


class OrganizationReviewRequest(BaseModel):
    status: str = Field(pattern="^(verified|rejected|pending)$")
    notes: str = Field(min_length=5, max_length=2000)


class FieldEvidenceReviewRequest(BaseModel):
    evidence_url: AnyHttpUrl
    checked_value: str = Field(min_length=1, max_length=5000)
    result: str = Field(pattern="^(confirmed|failed|needs_review)$")
    review_notes: str = Field(min_length=5, max_length=3000)


class AdminOpportunityUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=4, max_length=320)
    provider_name: str | None = Field(default=None, min_length=2, max_length=240)
    slug: str | None = Field(default=None, min_length=4, max_length=360, pattern="^[a-z0-9]+(?:-[a-z0-9]+)*$")
    kind: str | None = Field(default=None, pattern="^(scholarship|admission|job|internship|fellowship|grant|research|competition|conference|volunteering|course|exchange|other)$")
    official_url: AnyHttpUrl | None = None
    original_source_url: AnyHttpUrl | None = None
    application_url: AnyHttpUrl | None = None
    description: str | None = Field(default=None, max_length=20000)
    subcategory: str | None = Field(default=None, max_length=140)
    country_code: str | None = Field(default=None, min_length=2, max_length=2)
    city: str | None = Field(default=None, max_length=140)
    degree_level: str | None = Field(default=None, max_length=90)
    field_of_study: list[str] | None = None
    eligible_nationalities: list[str] | None = None
    funding_type: str | None = Field(default=None, max_length=80)
    tuition_coverage: str | None = Field(default=None, max_length=180)
    application_fee_status: str | None = Field(default=None, pattern="^(unknown|free|paid)$")
    application_fee_amount: Decimal | None = None
    application_fee_currency: str | None = Field(default=None, min_length=3, max_length=3)
    compensation_status: str | None = Field(default=None, pattern="^(unknown|paid|unpaid)$")
    salary_amount: Decimal | None = None
    salary_currency: str | None = Field(default=None, min_length=3, max_length=3)
    stipend_amount: Decimal | None = None
    stipend_currency: str | None = Field(default=None, min_length=3, max_length=3)
    tuition_fee_amount: Decimal | None = None
    tuition_fee_currency: str | None = Field(default=None, min_length=3, max_length=3)
    tuition_status: str | None = Field(default=None, pattern="^(unknown|free|paid|waived)$")
    duration_text: str | None = Field(default=None, max_length=140)
    opening_date: datetime | None = None
    deadline: datetime | None = None
    deadline_timezone: str | None = Field(default=None, max_length=80)
    visa_sponsorship: bool | None = None
    ielts_requirement: str | None = None
    ielts_not_required: bool | None = None
    toefl_requirement: str | None = None
    alternative_english_proof: str | None = None
    entrance_exam: str | None = None
    entrance_exam_required: bool | None = None
    english_taught: bool | None = None
    benefits: list[str] | None = None
    required_documents: list[str] | None = None
    maximum_age: int | None = Field(default=None, ge=1, le=120)
    minimum_gpa: str | None = Field(default=None, max_length=60)
    minimum_percentage: Decimal | None = Field(default=None, ge=0, le=100)


class DiscoveredCandidateDraftRequest(BaseModel):
    kind: str = Field(pattern="^(scholarship|admission|job|internship|fellowship|grant|research|competition|conference|volunteering|course|exchange|other)$")
    subcategory: str | None = Field(default=None, max_length=140)
    country_code: str | None = Field(default=None, min_length=2, max_length=2)
    city: str | None = Field(default=None, max_length=140)
    description: str | None = Field(default=None, max_length=20000)
    application_url: AnyHttpUrl | None = None
    degree_level: str | None = Field(default=None, max_length=90)
    field_of_study: list[str] | None = None
    funding_type: str | None = Field(default=None, max_length=80)
    deadline: datetime | None = None
    deadline_timezone: str | None = Field(default=None, max_length=80)
    reviewer_notes: str = Field(min_length=5, max_length=2000)

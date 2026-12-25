from __future__ import annotations
from datetime import datetime
from decimal import Decimal
from typing import Any
from uuid import UUID
from pydantic import BaseModel, ConfigDict, Field

class PublicOpportunity(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: UUID
    title: str
    slug: str
    kind: str
    subcategory: str | None = None
    provider_name: str | None = None
    country_code: str | None = None
    city: str | None = None
    location_text: str | None = None
    description: str | None = None
    eligibility_summary: str | None = None
    degree_level: str | None = None
    field_of_study: list[str] | None = None
    eligible_nationalities: list[str] | None = None
    eligibility_rules: dict[str, Any] | None = None
    benefits: list[str] | None = None
    required_documents: list[str] | None = None
    required_skills: list[str] | None = None
    minimum_gpa: str | None = None
    minimum_percentage: Decimal | None = None
    maximum_age: int | None = None
    ielts_requirement: str | None = None
    ielts_not_required: bool | None = None
    ielts_evidence_url: str | None = None
    toefl_requirement: str | None = None
    alternative_english_proof: str | None = None
    entrance_exam: str | None = None
    entrance_exam_required: bool | None = None
    entrance_exam_evidence_url: str | None = None
    english_taught: bool | None = None
    interview_required: bool | None = None
    funding_type: str | None = None
    tuition_coverage: str | None = None
    tuition_fee_amount: Decimal | None = None
    tuition_fee_currency: str | None = None
    application_fee_amount: Decimal | None = None
    application_fee_currency: str | None = None
    application_fee_status: str
    compensation_status: str
    salary_amount: Decimal | None = None
    salary_currency: str | None = None
    stipend_amount: Decimal | None = None
    stipend_currency: str | None = None
    amount_frequency: str | None = None
    accommodation_support: str | None = None
    travel_support: str | None = None
    insurance_support: str | None = None
    additional_benefits: list[str] | None = None
    duration_text: str | None = None
    working_hours: str | None = None
    employment_type: str | None = None
    work_arrangement: str | None = None
    visa_sponsorship: bool | None = None
    work_permit_information: str | None = None
    certificate_available: bool | None = None
    language_of_opportunity: list[str] | None = None
    opening_date: datetime | None = None
    deadline: datetime | None = None
    deadline_timezone: str | None = None
    event_start: datetime | None = None
    event_end: datetime | None = None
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
    accreditation_evidence_url: str | None = None
    verified_status: str

class UniversityPage(BaseModel):
    items: list[PublicUniversity]
    page: int
    page_size: int
    total: int

class PublicCountry(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    country_code: str
    name: str
    region: str | None = None
    official_education_url: str | None = None
    official_jobs_url: str | None = None

class CountryPage(BaseModel):
    items: list[PublicCountry]
    total: int

class PublicProgramme(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: UUID
    university_id: UUID
    name: str
    degree_level: str
    field_of_study: str | None = None
    duration_text: str | None = None
    language_of_instruction: list[str] | None = None
    tuition_per_semester: Decimal | None = None
    annual_tuition: Decimal | None = None
    tuition_currency: str | None = None
    application_fee: Decimal | None = None
    application_fee_currency: str | None = None
    application_fee_waived: bool | None = None
    opening_date: datetime | None = None
    deadline: datetime | None = None
    intake_periods: list[str] | None = None
    minimum_gpa: str | None = None
    minimum_percentage: Decimal | None = None
    ielts_requirement: str | None = None
    ielts_not_required: bool | None = None
    ielts_evidence_url: str | None = None
    toefl_requirement: str | None = None
    entrance_exam_required: bool | None = None
    entrance_exam_evidence_url: str | None = None
    english_taught: bool | None = None
    application_fee_status: str
    tuition_status: str
    moi_accepted: bool | None = None
    english_certificate_accepted: bool | None = None
    entrance_test: str | None = None
    interview_required: bool | None = None
    required_documents: list[str] | None = None
    nationality_rules: dict[str, Any] | None = None
    financial_proof: str | None = None
    official_application_url: str | None = None
    status: str

class ProgrammePage(BaseModel):
    items: list[PublicProgramme]
    page: int
    page_size: int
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
    paid_application: bool | None = None
    no_ielts: bool | None = None
    no_entrance_exam: bool | None = None
    english_taught: bool | None = None
    tuition_free: bool | None = None
    exclude_country: str | None = None
    open_now: bool | None = None
    closing_soon_days: int | None = Field(default=None, ge=1, le=90)

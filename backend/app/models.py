"""Normalized RAHGO data model.

All public opportunities share one source-of-truth table; specialized modules
are represented by the kind/subcategory fields and structured eligibility,
benefit and requirement records. New content defaults to private review.
"""
from __future__ import annotations

import uuid
from datetime import datetime, timezone
from decimal import Decimal
from typing import Any

from sqlalchemy import (
    Boolean, Date, DateTime, ForeignKey, Index, Integer, JSON, Numeric,
    String, Text, UniqueConstraint, Uuid, func,
)
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class Base(DeclarativeBase):
    pass


class TimestampMixin:
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)


class Country(Base):
    __tablename__ = "countries"
    country_code: Mapped[str] = mapped_column(String(2), primary_key=True)
    name: Mapped[str] = mapped_column(String(120), unique=True, nullable=False)
    region: Mapped[str | None] = mapped_column(String(80))
    official_education_url: Mapped[str | None] = mapped_column(Text)
    official_jobs_url: Mapped[str | None] = mapped_column(Text)
    study_visa_url: Mapped[str | None] = mapped_column(Text)
    financial_proof_url: Mapped[str | None] = mapped_column(Text)
    living_cost_min: Mapped[Decimal | None] = mapped_column(Numeric(14, 2))
    living_cost_max: Mapped[Decimal | None] = mapped_column(Numeric(14, 2))
    living_cost_currency: Mapped[str | None] = mapped_column(String(3))
    living_cost_period: Mapped[str | None] = mapped_column(String(40))
    living_cost_source_url: Mapped[str | None] = mapped_column(Text)
    country_info_checked_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)


class Organization(TimestampMixin, Base):
    __tablename__ = "organizations"
    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    name: Mapped[str] = mapped_column(String(240), nullable=False)
    slug: Mapped[str] = mapped_column(String(260), unique=True, nullable=False)
    organization_type: Mapped[str] = mapped_column(String(50), default="provider", nullable=False)
    country_code: Mapped[str | None] = mapped_column(ForeignKey("countries.country_code"))
    city: Mapped[str | None] = mapped_column(String(120))
    website_url: Mapped[str | None] = mapped_column(Text)
    careers_url: Mapped[str | None] = mapped_column(Text)
    official_domain: Mapped[str | None] = mapped_column(String(255))
    verification_status: Mapped[str] = mapped_column(String(30), default="unverified", nullable=False)
    description: Mapped[str | None] = mapped_column(Text)


class University(TimestampMixin, Base):
    __tablename__ = "universities"
    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    name: Mapped[str] = mapped_column(String(260), nullable=False)
    slug: Mapped[str] = mapped_column(String(280), unique=True, nullable=False)
    country_code: Mapped[str] = mapped_column(ForeignKey("countries.country_code"), nullable=False)
    city: Mapped[str | None] = mapped_column(String(140))
    university_type: Mapped[str | None] = mapped_column(String(100))
    official_url: Mapped[str | None] = mapped_column(Text)
    admissions_url: Mapped[str | None] = mapped_column(Text)
    logo_url: Mapped[str | None] = mapped_column(Text)
    accreditation_evidence_url: Mapped[str | None] = mapped_column(Text)
    international_student_url: Mapped[str | None] = mapped_column(Text)
    description: Mapped[str | None] = mapped_column(Text)
    verified_status: Mapped[str] = mapped_column(String(30), default="unverified", nullable=False)
    publication_status: Mapped[str] = mapped_column(String(30), default="draft", nullable=False)


class UniversityCampus(TimestampMixin, Base):
    __tablename__ = "university_campuses"
    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    university_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("universities.id", ondelete="CASCADE"), nullable=False)
    name: Mapped[str] = mapped_column(String(180), nullable=False)
    country_code: Mapped[str] = mapped_column(ForeignKey("countries.country_code"), nullable=False)
    city: Mapped[str | None] = mapped_column(String(140))
    official_url: Mapped[str | None] = mapped_column(Text)


class Faculty(TimestampMixin, Base):
    __tablename__ = "faculties"
    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    university_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("universities.id", ondelete="CASCADE"), nullable=False)
    name: Mapped[str] = mapped_column(String(220), nullable=False)


class Department(TimestampMixin, Base):
    __tablename__ = "departments"
    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    university_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("universities.id", ondelete="CASCADE"), nullable=False)
    faculty_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("faculties.id", ondelete="SET NULL"))
    name: Mapped[str] = mapped_column(String(220), nullable=False)


class StudyProgramme(TimestampMixin, Base):
    __tablename__ = "study_programmes"
    __table_args__ = (Index("ix_programme_university_degree", "university_id", "degree_level"),)
    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    university_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("universities.id", ondelete="CASCADE"), nullable=False)
    department_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("departments.id", ondelete="SET NULL"))
    name: Mapped[str] = mapped_column(String(260), nullable=False)
    degree_level: Mapped[str] = mapped_column(String(80), nullable=False)
    field_of_study: Mapped[str | None] = mapped_column(String(180))
    duration_text: Mapped[str | None] = mapped_column(String(120))
    language_of_instruction: Mapped[list[str] | None] = mapped_column(JSON)
    tuition_per_semester: Mapped[Decimal | None] = mapped_column(Numeric(14, 2))
    annual_tuition: Mapped[Decimal | None] = mapped_column(Numeric(14, 2))
    tuition_currency: Mapped[str | None] = mapped_column(String(3))
    application_fee: Mapped[Decimal | None] = mapped_column(Numeric(14, 2))
    application_fee_currency: Mapped[str | None] = mapped_column(String(3))
    application_fee_status: Mapped[str] = mapped_column(String(20), default="unknown", nullable=False)
    application_fee_waived: Mapped[bool | None] = mapped_column(Boolean)
    tuition_status: Mapped[str] = mapped_column(String(20), default="unknown", nullable=False)
    opening_date: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    deadline: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    intake_periods: Mapped[list[str] | None] = mapped_column(JSON)
    minimum_gpa: Mapped[str | None] = mapped_column(String(50))
    minimum_percentage: Mapped[Decimal | None] = mapped_column(Numeric(5, 2))
    ielts_requirement: Mapped[str | None] = mapped_column(String(100))
    ielts_not_required: Mapped[bool | None] = mapped_column(Boolean)
    ielts_evidence_url: Mapped[str | None] = mapped_column(Text)
    toefl_requirement: Mapped[str | None] = mapped_column(String(100))
    entrance_exam_required: Mapped[bool | None] = mapped_column(Boolean)
    entrance_exam_evidence_url: Mapped[str | None] = mapped_column(Text)
    english_taught: Mapped[bool | None] = mapped_column(Boolean)
    moi_accepted: Mapped[bool | None] = mapped_column(Boolean)
    english_certificate_accepted: Mapped[bool | None] = mapped_column(Boolean)
    entrance_test: Mapped[str | None] = mapped_column(String(180))
    interview_required: Mapped[bool | None] = mapped_column(Boolean)
    required_documents: Mapped[list[str] | None] = mapped_column(JSON)
    nationality_rules: Mapped[dict[str, Any] | None] = mapped_column(JSON)
    financial_proof: Mapped[str | None] = mapped_column(Text)
    official_application_url: Mapped[str | None] = mapped_column(Text)
    source_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("sources.id", ondelete="SET NULL"))
    status: Mapped[str] = mapped_column(String(30), default="pending_review", nullable=False)


class OpportunityUniversity(Base):
    __tablename__ = "opportunity_universities"
    opportunity_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("opportunities.id", ondelete="CASCADE"), primary_key=True)
    university_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("universities.id", ondelete="CASCADE"), primary_key=True)
    programme_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("study_programmes.id", ondelete="SET NULL"))
    relationship_type: Mapped[str] = mapped_column(String(60), default="participating_university", nullable=False)


class Opportunity(TimestampMixin, Base):
    __tablename__ = "opportunities"
    __table_args__ = (
        Index("ix_opportunities_public_kind_deadline", "publication_status", "kind", "deadline"),
        Index("ix_opportunities_country_kind", "country_code", "kind"),
        Index("ix_opportunities_status_updated", "status", "updated_at"),
    )
    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    title: Mapped[str] = mapped_column(String(320), nullable=False)
    slug: Mapped[str] = mapped_column(String(360), unique=True, nullable=False)
    kind: Mapped[str] = mapped_column(String(50), nullable=False)
    subcategory: Mapped[str | None] = mapped_column(String(140))
    provider_name: Mapped[str | None] = mapped_column(String(240))
    provider_organization_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("organizations.id", ondelete="SET NULL"))
    university_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("universities.id", ondelete="SET NULL"))
    country_code: Mapped[str | None] = mapped_column(ForeignKey("countries.country_code"))
    city: Mapped[str | None] = mapped_column(String(140))
    location_text: Mapped[str | None] = mapped_column(Text)
    description: Mapped[str | None] = mapped_column(Text)
    eligibility_summary: Mapped[str | None] = mapped_column(Text)
    degree_level: Mapped[str | None] = mapped_column(String(90))
    field_of_study: Mapped[list[str] | None] = mapped_column(JSON)
    eligible_nationalities: Mapped[list[str] | None] = mapped_column(JSON)
    eligibility_rules: Mapped[dict[str, Any] | None] = mapped_column(JSON)
    benefits: Mapped[list[str] | None] = mapped_column(JSON)
    required_documents: Mapped[list[str] | None] = mapped_column(JSON)
    required_skills: Mapped[list[str] | None] = mapped_column(JSON)
    experience_requirement: Mapped[str | None] = mapped_column(String(180))
    minimum_gpa: Mapped[str | None] = mapped_column(String(60))
    minimum_percentage: Mapped[Decimal | None] = mapped_column(Numeric(5, 2))
    maximum_age: Mapped[int | None] = mapped_column(Integer)
    ielts_requirement: Mapped[str | None] = mapped_column(String(120))
    toefl_requirement: Mapped[str | None] = mapped_column(String(120))
    alternative_english_proof: Mapped[str | None] = mapped_column(Text)
    entrance_exam: Mapped[str | None] = mapped_column(String(180))
    interview_required: Mapped[bool | None] = mapped_column(Boolean)
    ielts_not_required: Mapped[bool | None] = mapped_column(Boolean)
    ielts_evidence_url: Mapped[str | None] = mapped_column(Text)
    entrance_exam_required: Mapped[bool | None] = mapped_column(Boolean)
    entrance_exam_evidence_url: Mapped[str | None] = mapped_column(Text)
    english_taught: Mapped[bool | None] = mapped_column(Boolean)
    funding_type: Mapped[str | None] = mapped_column(String(80))
    tuition_coverage: Mapped[str | None] = mapped_column(String(180))
    tuition_fee_amount: Mapped[Decimal | None] = mapped_column(Numeric(14, 2))
    tuition_fee_currency: Mapped[str | None] = mapped_column(String(3))
    tuition_status: Mapped[str] = mapped_column(String(20), default="unknown", nullable=False)
    application_fee_amount: Mapped[Decimal | None] = mapped_column(Numeric(14, 2))
    application_fee_currency: Mapped[str | None] = mapped_column(String(3))
    application_fee_status: Mapped[str] = mapped_column(String(20), default="unknown", nullable=False)
    compensation_status: Mapped[str] = mapped_column(String(20), default="unknown", nullable=False)
    salary_amount: Mapped[Decimal | None] = mapped_column(Numeric(14, 2))
    salary_currency: Mapped[str | None] = mapped_column(String(3))
    stipend_amount: Mapped[Decimal | None] = mapped_column(Numeric(14, 2))
    stipend_currency: Mapped[str | None] = mapped_column(String(3))
    amount_frequency: Mapped[str | None] = mapped_column(String(40))
    accommodation_support: Mapped[str | None] = mapped_column(String(180))
    travel_support: Mapped[str | None] = mapped_column(String(180))
    insurance_support: Mapped[str | None] = mapped_column(String(180))
    additional_benefits: Mapped[list[str] | None] = mapped_column(JSON)
    duration_text: Mapped[str | None] = mapped_column(String(140))
    working_hours: Mapped[str | None] = mapped_column(String(100))
    employment_type: Mapped[str | None] = mapped_column(String(80))
    work_arrangement: Mapped[str | None] = mapped_column(String(40))
    visa_sponsorship: Mapped[bool | None] = mapped_column(Boolean)
    work_permit_information: Mapped[str | None] = mapped_column(Text)
    certificate_available: Mapped[bool | None] = mapped_column(Boolean)
    language_of_opportunity: Mapped[list[str] | None] = mapped_column(JSON)
    opening_date: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    deadline: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    deadline_timezone: Mapped[str | None] = mapped_column(String(80))
    event_start: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    event_end: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    official_url: Mapped[str] = mapped_column(Text, nullable=False)
    application_url: Mapped[str | None] = mapped_column(Text)
    original_source_url: Mapped[str] = mapped_column(Text, nullable=False)
    source_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("sources.id", ondelete="SET NULL"))
    source_type: Mapped[str | None] = mapped_column(String(50))
    discovered_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
    last_checked_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    last_verified_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    field_verification: Mapped[dict[str, Any] | None] = mapped_column(JSON)
    status: Mapped[str] = mapped_column(String(30), default="open", nullable=False)
    verification_status: Mapped[str] = mapped_column(String(30), default="unverified", nullable=False)
    publication_status: Mapped[str] = mapped_column(String(30), default="pending_review", nullable=False)
    quality_flags: Mapped[list[str] | None] = mapped_column(JSON)
    update_history: Mapped[list[dict[str, Any]] | None] = mapped_column(JSON)
    archived_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    published_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class Source(TimestampMixin, Base):
    __tablename__ = "sources"
    __table_args__ = (UniqueConstraint("canonical_url", name="uq_sources_canonical_url"),)
    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    name: Mapped[str] = mapped_column(String(240), nullable=False)
    canonical_url: Mapped[str] = mapped_column(Text, nullable=False)
    domain: Mapped[str] = mapped_column(String(255), nullable=False)
    source_type: Mapped[str] = mapped_column(String(50), nullable=False)
    collection_method: Mapped[str] = mapped_column(String(50), default="manual", nullable=False)
    category_coverage: Mapped[list[str] | None] = mapped_column(JSON)
    api_endpoint: Mapped[str | None] = mapped_column(Text)
    rss_feed_url: Mapped[str | None] = mapped_column(Text)
    structured_feed_url: Mapped[str | None] = mapped_column(Text)
    allowed_paths: Mapped[list[str] | None] = mapped_column(JSON)
    terms_url: Mapped[str | None] = mapped_column(Text)
    legal_review_notes: Mapped[str | None] = mapped_column(Text)
    last_http_status: Mapped[int | None] = mapped_column(Integer)
    terms_review_url: Mapped[str | None] = mapped_column(Text)
    robots_reviewed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    permission_status: Mapped[str] = mapped_column(String(40), default="not_reviewed", nullable=False)
    approval_status: Mapped[str] = mapped_column(String(40), default="pending_review", nullable=False)
    health_status: Mapped[str] = mapped_column(String(40), default="not_tested", nullable=False)
    schedule_cron: Mapped[str | None] = mapped_column(String(100))
    rate_limit_per_hour: Mapped[int | None] = mapped_column(Integer)
    last_checked_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    last_success_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    last_error: Mapped[str | None] = mapped_column(Text)
    notes: Mapped[str | None] = mapped_column(Text)


class OpportunitySource(Base):
    __tablename__ = "opportunity_sources"
    opportunity_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("opportunities.id", ondelete="CASCADE"), primary_key=True)
    source_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("sources.id", ondelete="CASCADE"), primary_key=True)
    original_url: Mapped[str] = mapped_column(Text, nullable=False)
    relation_type: Mapped[str] = mapped_column(String(50), default="primary", nullable=False)
    last_checked_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class EligibilityRule(TimestampMixin, Base):
    __tablename__ = "eligibility_rules"
    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    opportunity_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("opportunities.id", ondelete="CASCADE"), nullable=False)
    rule_type: Mapped[str] = mapped_column(String(60), nullable=False)
    rule_value: Mapped[dict[str, Any]] = mapped_column(JSON, nullable=False)
    source_evidence_url: Mapped[str | None] = mapped_column(Text)
    verified: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)


class VerificationRecord(TimestampMixin, Base):
    __tablename__ = "verification_records"
    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    opportunity_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("opportunities.id", ondelete="CASCADE"), nullable=False)
    source_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("sources.id", ondelete="SET NULL"))
    field_name: Mapped[str] = mapped_column(String(100), nullable=False)
    checked_value: Mapped[str | None] = mapped_column(Text)
    evidence_url: Mapped[str] = mapped_column(Text, nullable=False)
    result: Mapped[str] = mapped_column(String(30), nullable=False)
    reviewer_id: Mapped[uuid.UUID | None] = mapped_column(Uuid(as_uuid=True))
    review_notes: Mapped[str | None] = mapped_column(Text)


class OpportunityUpdate(TimestampMixin, Base):
    __tablename__ = "opportunity_updates"
    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    opportunity_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("opportunities.id", ondelete="CASCADE"), nullable=False)
    field_name: Mapped[str] = mapped_column(String(100), nullable=False)
    old_value: Mapped[str | None] = mapped_column(Text)
    proposed_value: Mapped[str | None] = mapped_column(Text)
    evidence_url: Mapped[str | None] = mapped_column(Text)
    status: Mapped[str] = mapped_column(String(30), default="pending_review", nullable=False)


class AgentTask(TimestampMixin, Base):
    __tablename__ = "agent_tasks"
    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    agent_id: Mapped[str] = mapped_column(String(80), nullable=False)
    source_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("sources.id", ondelete="SET NULL"))
    task_type: Mapped[str] = mapped_column(String(80), nullable=False)
    status: Mapped[str] = mapped_column(String(30), default="queued", nullable=False)
    attempt_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    input_payload: Mapped[dict[str, Any] | None] = mapped_column(JSON)
    output_payload: Mapped[dict[str, Any] | None] = mapped_column(JSON)
    error_summary: Mapped[str | None] = mapped_column(Text)
    created_by_admin_id: Mapped[uuid.UUID | None] = mapped_column(Uuid(as_uuid=True))


class AgentRun(TimestampMixin, Base):
    __tablename__ = "agent_runs"
    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    task_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("agent_tasks.id", ondelete="SET NULL"))
    agent_id: Mapped[str] = mapped_column(String(80), nullable=False)
    provider: Mapped[str] = mapped_column(String(50), default="tinyfish", nullable=False)
    provider_run_id: Mapped[str | None] = mapped_column(String(160), unique=True)
    status: Mapped[str] = mapped_column(String(30), default="queued", nullable=False)
    started_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    finished_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    cost_amount: Mapped[Decimal | None] = mapped_column(Numeric(12, 4))
    result_summary: Mapped[dict[str, Any] | None] = mapped_column(JSON)
    error_summary: Mapped[str | None] = mapped_column(Text)


class PublishingReview(TimestampMixin, Base):
    __tablename__ = "publishing_reviews"
    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    opportunity_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("opportunities.id", ondelete="CASCADE"), nullable=False)
    status: Mapped[str] = mapped_column(String(30), default="pending_review", nullable=False)
    reviewer_id: Mapped[uuid.UUID | None] = mapped_column(Uuid(as_uuid=True))
    decision: Mapped[str | None] = mapped_column(String(30))
    decision_reason: Mapped[str | None] = mapped_column(Text)
    decided_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class User(TimestampMixin, Base):
    __tablename__ = "users"
    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    full_name: Mapped[str] = mapped_column(String(180), nullable=False)
    email: Mapped[str] = mapped_column(String(320), unique=True, nullable=False, index=True)
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    email_verified_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    account_status: Mapped[str] = mapped_column(String(30), default="pending_email", nullable=False)
    terms_accepted_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    privacy_accepted_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    terms_version: Mapped[str | None] = mapped_column(String(40))
    privacy_version: Mapped[str | None] = mapped_column(String(40))
    country_code: Mapped[str | None] = mapped_column(ForeignKey("countries.country_code"))
    preferred_language: Mapped[str] = mapped_column(String(10), default="en", nullable=False)


class SavedOpportunity(Base):
    __tablename__ = "saved_opportunities"
    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    opportunity_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("opportunities.id", ondelete="CASCADE"), primary_key=True)
    saved_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)


class Application(TimestampMixin, Base):
    __tablename__ = "applications"
    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    opportunity_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("opportunities.id", ondelete="CASCADE"), nullable=False)
    status: Mapped[str] = mapped_column(String(40), default="interested", nullable=False)
    personal_deadline: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    applied_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    notes: Mapped[str | None] = mapped_column(Text)


class ApplicationDocument(TimestampMixin, Base):
    __tablename__ = "application_documents"
    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    application_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("applications.id", ondelete="CASCADE"))
    education_record_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("education_records.id", ondelete="SET NULL"), index=True)
    original_filename: Mapped[str] = mapped_column(String(255), nullable=False)
    object_key: Mapped[str] = mapped_column(Text, nullable=False, unique=True)
    mime_type: Mapped[str] = mapped_column(String(120), nullable=False)
    file_size_bytes: Mapped[int] = mapped_column(Integer, nullable=False)
    document_type: Mapped[str] = mapped_column(String(50), nullable=False)
    encrypted_at_rest: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    upload_status: Mapped[str] = mapped_column(String(30), default="pending_upload", nullable=False)
    scan_status: Mapped[str] = mapped_column(String(30), default="pending_scan", nullable=False)
    sha256_hash: Mapped[str | None] = mapped_column(String(64))
    scanned_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    scan_error: Mapped[str | None] = mapped_column(Text)


class SearchAlert(TimestampMixin, Base):
    __tablename__ = "search_alerts"
    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    query_payload: Mapped[dict[str, Any]] = mapped_column(JSON, nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    frequency: Mapped[str] = mapped_column(String(30), default="daily", nullable=False)


class AuditLog(TimestampMixin, Base):
    __tablename__ = "audit_logs"
    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    actor_type: Mapped[str] = mapped_column(String(30), nullable=False)
    actor_id: Mapped[uuid.UUID | None] = mapped_column(Uuid(as_uuid=True))
    action: Mapped[str] = mapped_column(String(120), nullable=False)
    resource_type: Mapped[str] = mapped_column(String(80), nullable=False)
    resource_id: Mapped[uuid.UUID | None] = mapped_column(Uuid(as_uuid=True))
    ip_address: Mapped[str | None] = mapped_column(String(45))
    metadata_json: Mapped[dict[str, Any] | None] = mapped_column(JSON)


class UserProfile(TimestampMixin, Base):
    __tablename__ = "user_profiles"
    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    nationality_code: Mapped[str | None] = mapped_column(ForeignKey("countries.country_code"))
    education_level: Mapped[str | None] = mapped_column(String(90))
    institution_name: Mapped[str | None] = mapped_column(String(240))
    graduation_year: Mapped[int | None] = mapped_column(Integer)
    field_of_study: Mapped[str | None] = mapped_column(String(180))
    experience_years: Mapped[Decimal | None] = mapped_column(Numeric(4, 1))
    skills: Mapped[list[str] | None] = mapped_column(JSON)
    languages: Mapped[list[str] | None] = mapped_column(JSON)
    preferred_countries: Mapped[list[str] | None] = mapped_column(JSON)
    discovery_preferences: Mapped[dict[str, Any] | None] = mapped_column(JSON)
    phone_number: Mapped[str | None] = mapped_column(String(16))


class EducationRecord(TimestampMixin, Base):
    __tablename__ = "education_records"
    __table_args__ = (
        Index("ix_education_user_chronology", "user_id", "start_year", "start_month"),
        Index("ix_education_user_highest", "user_id", "is_highest"),
    )
    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    education_level: Mapped[str] = mapped_column(String(50), nullable=False)
    degree_title: Mapped[str] = mapped_column(String(180), nullable=False)
    field_of_study: Mapped[str | None] = mapped_column(String(180))
    specialization: Mapped[str | None] = mapped_column(String(180))
    subjects: Mapped[list[str]] = mapped_column(JSON, default=list, nullable=False)
    institution_name: Mapped[str] = mapped_column(String(240), nullable=False)
    country_code: Mapped[str | None] = mapped_column(ForeignKey("countries.country_code"))
    city: Mapped[str | None] = mapped_column(String(140))
    institution_type: Mapped[str | None] = mapped_column(String(60))
    study_mode: Mapped[str] = mapped_column(String(30), default="full_time", nullable=False)
    start_month: Mapped[int | None] = mapped_column(Integer)
    start_year: Mapped[int | None] = mapped_column(Integer)
    end_month: Mapped[int | None] = mapped_column(Integer)
    end_year: Mapped[int | None] = mapped_column(Integer)
    currently_studying: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    result_status: Mapped[str] = mapped_column(String(30), default="in_progress", nullable=False)
    grade_value: Mapped[str | None] = mapped_column(String(80))
    grading_scale: Mapped[str | None] = mapped_column(String(80))
    percentage: Mapped[Decimal | None] = mapped_column(Numeric(6, 2))
    class_division: Mapped[str | None] = mapped_column(String(80))
    verification_status: Mapped[str] = mapped_column(String(30), default="unverified", nullable=False)
    notes: Mapped[str | None] = mapped_column(Text)
    is_public: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    is_highest: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)


class UserSession(Base):
    __tablename__ = "user_sessions"
    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    session_token_hash: Mapped[str] = mapped_column(String(255), unique=True, nullable=False)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    revoked_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
    ip_address: Mapped[str | None] = mapped_column(String(45))
    user_agent: Mapped[str | None] = mapped_column(Text)


class AdminUser(Base):
    __tablename__ = "admin_users"
    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False)
    mfa_enabled: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    totp_secret_ciphertext: Mapped[str | None] = mapped_column(Text)
    status: Mapped[str] = mapped_column(String(30), default="pending_bootstrap", nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)


class AdminRole(Base):
    __tablename__ = "admin_roles"
    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    name: Mapped[str] = mapped_column(String(80), unique=True, nullable=False)
    description: Mapped[str | None] = mapped_column(Text)


class AdminPermission(Base):
    __tablename__ = "admin_permissions"
    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    permission_key: Mapped[str] = mapped_column(String(120), unique=True, nullable=False)
    description: Mapped[str | None] = mapped_column(Text)


class AdminUserRole(Base):
    __tablename__ = "admin_user_roles"
    admin_user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("admin_users.id", ondelete="CASCADE"), primary_key=True)
    role_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("admin_roles.id", ondelete="CASCADE"), primary_key=True)


class AdminRolePermission(Base):
    __tablename__ = "admin_role_permissions"
    role_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("admin_roles.id", ondelete="CASCADE"), primary_key=True)
    permission_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("admin_permissions.id", ondelete="CASCADE"), primary_key=True)


class OrganizationUser(Base):
    __tablename__ = "organization_users"
    organization_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("organizations.id", ondelete="CASCADE"), primary_key=True)
    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    role: Mapped[str] = mapped_column(String(50), default="owner", nullable=False)
    joined_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)


class OrganizationVerification(TimestampMixin, Base):
    __tablename__ = "organization_verifications"
    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    organization_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("organizations.id", ondelete="CASCADE"), nullable=False)
    evidence_url: Mapped[str | None] = mapped_column(Text)
    verification_type: Mapped[str] = mapped_column(String(50), nullable=False)
    status: Mapped[str] = mapped_column(String(30), default="pending_review", nullable=False)
    reviewer_id: Mapped[uuid.UUID | None] = mapped_column(Uuid(as_uuid=True))
    notes: Mapped[str | None] = mapped_column(Text)


class ApplicationReminder(TimestampMixin, Base):
    __tablename__ = "application_reminders"
    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    application_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("applications.id", ondelete="CASCADE"), nullable=False)
    remind_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    message: Mapped[str] = mapped_column(String(240), nullable=False)
    sent_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class SubscriptionPlan(Base):
    __tablename__ = "subscription_plans"
    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    code: Mapped[str] = mapped_column(String(60), unique=True, nullable=False)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    audience: Mapped[str] = mapped_column(String(30), nullable=False)
    amount: Mapped[Decimal] = mapped_column(Numeric(12, 2), default=0, nullable=False)
    currency: Mapped[str] = mapped_column(String(3), default="USD", nullable=False)
    billing_interval: Mapped[str] = mapped_column(String(30), default="none", nullable=False)
    features: Mapped[dict[str, Any] | None] = mapped_column(JSON)
    is_active: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)


class Subscription(TimestampMixin, Base):
    __tablename__ = "subscriptions"
    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"))
    organization_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("organizations.id", ondelete="SET NULL"))
    plan_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("subscription_plans.id"), nullable=False)
    provider_subscription_id: Mapped[str | None] = mapped_column(String(180), unique=True)
    status: Mapped[str] = mapped_column(String(30), default="inactive", nullable=False)
    current_period_start: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    current_period_end: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    cancel_at_period_end: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)


class Payment(TimestampMixin, Base):
    __tablename__ = "payments"
    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"))
    organization_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("organizations.id", ondelete="SET NULL"))
    subscription_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("subscriptions.id", ondelete="SET NULL"))
    provider: Mapped[str] = mapped_column(String(50), nullable=False)
    provider_payment_id: Mapped[str | None] = mapped_column(String(180), unique=True)
    amount: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False)
    currency: Mapped[str] = mapped_column(String(3), nullable=False)
    status: Mapped[str] = mapped_column(String(30), default="pending", nullable=False)
    paid_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class Invoice(TimestampMixin, Base):
    __tablename__ = "invoices"
    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    payment_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("payments.id", ondelete="RESTRICT"), nullable=False)
    invoice_number: Mapped[str] = mapped_column(String(80), unique=True, nullable=False)
    status: Mapped[str] = mapped_column(String(30), default="issued", nullable=False)
    issued_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)


class Refund(TimestampMixin, Base):
    __tablename__ = "refunds"
    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    payment_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("payments.id", ondelete="RESTRICT"), nullable=False)
    provider_refund_id: Mapped[str | None] = mapped_column(String(180), unique=True)
    amount: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False)
    currency: Mapped[str] = mapped_column(String(3), nullable=False)
    status: Mapped[str] = mapped_column(String(30), default="requested", nullable=False)
    reason: Mapped[str | None] = mapped_column(Text)


class PaymentWebhook(Base):
    __tablename__ = "payment_webhooks"
    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    provider: Mapped[str] = mapped_column(String(50), nullable=False)
    provider_event_id: Mapped[str] = mapped_column(String(180), nullable=False)
    signature_valid: Mapped[bool] = mapped_column(Boolean, nullable=False)
    processed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    processing_status: Mapped[str] = mapped_column(String(30), default="received", nullable=False)
    payload_hash: Mapped[str] = mapped_column(String(128), nullable=False)
    __table_args__ = (UniqueConstraint("provider", "provider_event_id", name="uq_payment_webhook_event"),)


class Notification(TimestampMixin, Base):
    __tablename__ = "notifications"
    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    organization_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("organizations.id", ondelete="CASCADE"))
    notification_type: Mapped[str] = mapped_column(String(60), nullable=False)
    title: Mapped[str] = mapped_column(String(180), nullable=False)
    body: Mapped[str] = mapped_column(Text, nullable=False)
    data: Mapped[dict[str, Any] | None] = mapped_column(JSON)
    read_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class SupportTicket(TimestampMixin, Base):
    __tablename__ = "support_tickets"
    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"))
    subject: Mapped[str] = mapped_column(String(200), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    status: Mapped[str] = mapped_column(String(30), default="open", nullable=False)
    priority: Mapped[str] = mapped_column(String(20), default="normal", nullable=False)


class WebsitePage(TimestampMixin, Base):
    __tablename__ = "website_pages"
    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    slug: Mapped[str] = mapped_column(String(180), unique=True, nullable=False)
    title: Mapped[str] = mapped_column(String(220), nullable=False)
    body_markdown: Mapped[str] = mapped_column(Text, nullable=False)
    publication_status: Mapped[str] = mapped_column(String(30), default="draft", nullable=False)


class Language(Base):
    __tablename__ = "languages"
    code: Mapped[str] = mapped_column(String(10), primary_key=True)
    name: Mapped[str] = mapped_column(String(100), nullable=False)
    direction: Mapped[str] = mapped_column(String(3), default="ltr", nullable=False)
    is_enabled: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)


class Translation(TimestampMixin, Base):
    __tablename__ = "translations"
    __table_args__ = (UniqueConstraint("language_code", "translation_key", name="uq_translation_language_key"),)
    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    language_code: Mapped[str] = mapped_column(ForeignKey("languages.code", ondelete="CASCADE"), nullable=False)
    translation_key: Mapped[str] = mapped_column(String(240), nullable=False)
    translated_text: Mapped[str] = mapped_column(Text, nullable=False)
    review_status: Mapped[str] = mapped_column(String(30), default="draft", nullable=False)


class NewsletterSubscriber(Base):
    __tablename__ = "newsletter_subscribers"
    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    email: Mapped[str] = mapped_column(String(320), unique=True, nullable=False)
    consent_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    consent_source: Mapped[str] = mapped_column(String(80), default="website", nullable=False)
    verified_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    confirm_token_hash: Mapped[str | None] = mapped_column(String(64), unique=True)
    confirm_expires_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    unsubscribe_token_hash: Mapped[str | None] = mapped_column(String(64), unique=True)
    unsubscribed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class BackgroundJobLog(TimestampMixin, Base):
    __tablename__ = "background_job_logs"
    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    queue_name: Mapped[str] = mapped_column(String(80), nullable=False)
    job_name: Mapped[str] = mapped_column(String(160), nullable=False)
    status: Mapped[str] = mapped_column(String(30), nullable=False)
    duration_ms: Mapped[int | None] = mapped_column(Integer)
    error_summary: Mapped[str | None] = mapped_column(Text)


class SystemSetting(TimestampMixin, Base):
    __tablename__ = "system_settings"
    key: Mapped[str] = mapped_column(String(160), primary_key=True)
    value: Mapped[dict[str, Any]] = mapped_column(JSON, nullable=False)
    is_secret_reference: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)


class Advertisement(TimestampMixin, Base):
    __tablename__ = "advertisements"
    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    title: Mapped[str] = mapped_column(String(180), nullable=False)
    target_url: Mapped[str] = mapped_column(Text, nullable=False)
    placement: Mapped[str] = mapped_column(String(60), nullable=False)
    sponsor_name: Mapped[str] = mapped_column(String(180), nullable=False)
    starts_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    ends_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    status: Mapped[str] = mapped_column(String(30), default="draft", nullable=False)


class EmailVerificationToken(Base):
    __tablename__ = "email_verification_tokens"
    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    token_hash: Mapped[str] = mapped_column(String(64), unique=True, nullable=False)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    consumed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)


class PasswordResetToken(Base):
    __tablename__ = "password_reset_tokens"
    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    token_hash: Mapped[str] = mapped_column(String(64), unique=True, nullable=False)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    consumed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)


class AuthAttempt(Base):
    __tablename__ = "auth_attempts"
    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    action: Mapped[str] = mapped_column(String(40), nullable=False)
    ip_hash: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    subject_hash: Mapped[str | None] = mapped_column(String(64), index=True)
    succeeded: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)


class AdminSession(Base):
    __tablename__ = "admin_sessions"
    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    admin_user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("admin_users.id", ondelete="CASCADE"), nullable=False, index=True)
    token_hash: Mapped[str] = mapped_column(String(64), unique=True, nullable=False)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    revoked_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
    ip_address: Mapped[str | None] = mapped_column(String(45))
    user_agent: Mapped[str | None] = mapped_column(Text)


class AdminAuthAttempt(Base):
    __tablename__ = "admin_auth_attempts"
    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    ip_hash: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    email_hash: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    succeeded: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)


class AdminMfaChallenge(Base):
    __tablename__ = "admin_mfa_challenges"
    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    admin_user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("admin_users.id", ondelete="CASCADE"), nullable=False, index=True)
    secret_ciphertext: Mapped[str] = mapped_column(Text, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    confirmed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class OpportunityReport(TimestampMixin, Base):
    __tablename__ = "opportunity_reports"
    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    opportunity_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("opportunities.id", ondelete="CASCADE"), nullable=False, index=True)
    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    report_type: Mapped[str] = mapped_column(String(60), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    status: Mapped[str] = mapped_column(String(30), default="open", nullable=False)
    reviewed_by: Mapped[uuid.UUID | None] = mapped_column(Uuid(as_uuid=True))
    reviewed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    resolution_notes: Mapped[str | None] = mapped_column(Text)


class DeviceRegistration(TimestampMixin, Base):
    __tablename__ = "device_registrations"
    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    expo_push_token: Mapped[str] = mapped_column(String(255), unique=True, nullable=False)
    platform: Mapped[str] = mapped_column(String(20), nullable=False)
    device_id: Mapped[str | None] = mapped_column(String(160))
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    last_seen_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)


class PushDeliveryLog(TimestampMixin, Base):
    __tablename__ = "push_delivery_logs"
    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    notification_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("notifications.id", ondelete="SET NULL"))
    device_registration_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("device_registrations.id", ondelete="SET NULL"))
    expo_push_token_hash: Mapped[str] = mapped_column(String(64), nullable=False)
    status: Mapped[str] = mapped_column(String(30), default="queued", nullable=False)
    provider_ticket_id: Mapped[str | None] = mapped_column(String(160))
    error_summary: Mapped[str | None] = mapped_column(Text)
    delivered_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class NewsletterCampaign(TimestampMixin, Base):
    __tablename__ = "newsletter_campaigns"
    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    subject: Mapped[str] = mapped_column(String(240), nullable=False)
    body_text: Mapped[str] = mapped_column(Text, nullable=False)
    status: Mapped[str] = mapped_column(String(30), default="draft", nullable=False)
    queued_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    started_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    recipient_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    sent_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    failed_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    created_by_admin_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("admin_users.id", ondelete="SET NULL"))



class SourceDiscoveryCandidate(TimestampMixin, Base):
    __tablename__ = "source_discovery_candidates"
    __table_args__ = (
        UniqueConstraint("canonical_url", name="uq_discovery_candidate_url"),
        Index("ix_discovery_candidate_status_seen", "status", "last_seen_at"),
    )
    id: Mapped[uuid.UUID] = mapped_column(Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4)
    source_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("sources.id", ondelete="CASCADE"), nullable=False)
    agent_task_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("agent_tasks.id", ondelete="SET NULL"))
    title: Mapped[str] = mapped_column(String(320), nullable=False)
    normalized_title: Mapped[str] = mapped_column(String(320), nullable=False, index=True)
    canonical_url: Mapped[str] = mapped_column(Text, nullable=False)
    summary: Mapped[str | None] = mapped_column(Text)
    published_at_raw: Mapped[str | None] = mapped_column(String(180))
    discovered_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
    last_seen_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
    status: Mapped[str] = mapped_column(String(30), default="pending_review", nullable=False)
    duplicate_of_opportunity_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("opportunities.id", ondelete="SET NULL"))
    created_opportunity_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("opportunities.id", ondelete="SET NULL"))
    reviewer_admin_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("admin_users.id", ondelete="SET NULL"))
    review_reason: Mapped[str | None] = mapped_column(Text)

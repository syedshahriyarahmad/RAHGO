from datetime import datetime
from typing import Any, Literal
from uuid import UUID
from pydantic import BaseModel, Field, field_validator


EducationLevel = Literal["primary","middle","secondary","higher_secondary","diploma","certificate","associate_degree","bachelors","masters","mphil","doctoral","postdoctoral","other"]
EducationStudyMode = Literal["full_time","part_time","distance","online"]
EducationResultStatus = Literal["completed","in_progress","discontinued"]
EducationVerificationStatus = Literal["unverified","pending","verified","rejected"]

class EducationRecordCreate(BaseModel):
    education_level: EducationLevel
    degree_title: str = Field(min_length=1,max_length=180)
    field_of_study: str | None = Field(default=None,max_length=180)
    specialization: str | None = Field(default=None,max_length=180)
    subjects: list[str] = Field(default_factory=list, max_length=30)
    institution_name: str = Field(min_length=1,max_length=240)
    country_code: str | None = Field(default=None,min_length=2,max_length=2)
    city: str | None = Field(default=None,max_length=140)
    institution_type: str | None = Field(default=None,max_length=60)
    study_mode: EducationStudyMode = "full_time"
    start_month: int | None = Field(default=None,ge=1,le=12)
    start_year: int | None = Field(default=None,ge=1900,le=2100)
    end_month: int | None = Field(default=None,ge=1,le=12)
    end_year: int | None = Field(default=None,ge=1900,le=2100)
    currently_studying: bool = False
    result_status: EducationResultStatus = "in_progress"
    grade_value: str | None = Field(default=None,max_length=80)
    grading_scale: str | None = Field(default=None,max_length=80)
    percentage: float | None = Field(default=None,ge=0,le=100)
    class_division: str | None = Field(default=None,max_length=80)
    notes: str | None = Field(default=None,max_length=3000)
    is_public: bool = False
    is_highest: bool = False

    @field_validator("subjects")
    @classmethod
    def normalize_subjects(cls, value: list[str]) -> list[str]:
        cleaned: list[str] = []
        seen: set[str] = set()
        for item in value:
            subject = " ".join(item.split())[:100]
            key = subject.casefold()
            if subject and key not in seen:
                seen.add(key)
                cleaned.append(subject)
        return cleaned

class EducationRecordUpdate(BaseModel):
    education_level: EducationLevel | None = None
    degree_title: str | None = Field(default=None,min_length=1,max_length=180)
    field_of_study: str | None = Field(default=None,max_length=180)
    specialization: str | None = Field(default=None,max_length=180)
    subjects: list[str] | None = Field(default=None, max_length=30)
    institution_name: str | None = Field(default=None,min_length=1,max_length=240)
    country_code: str | None = Field(default=None,min_length=2,max_length=2)
    city: str | None = Field(default=None,max_length=140)
    institution_type: str | None = Field(default=None,max_length=60)
    study_mode: EducationStudyMode | None = None
    start_month: int | None = Field(default=None,ge=1,le=12)
    start_year: int | None = Field(default=None,ge=1900,le=2100)
    end_month: int | None = Field(default=None,ge=1,le=12)
    end_year: int | None = Field(default=None,ge=1900,le=2100)
    currently_studying: bool | None = None
    result_status: EducationResultStatus | None = None
    grade_value: str | None = Field(default=None,max_length=80)
    grading_scale: str | None = Field(default=None,max_length=80)
    percentage: float | None = Field(default=None,ge=0,le=100)
    class_division: str | None = Field(default=None,max_length=80)
    notes: str | None = Field(default=None,max_length=3000)
    is_public: bool | None = None
    is_highest: bool | None = None

    @field_validator("subjects")
    @classmethod
    def normalize_subjects(cls, value: list[str] | None) -> list[str] | None:
        if value is None:
            return None
        cleaned: list[str] = []
        seen: set[str] = set()
        for item in value:
            subject = " ".join(item.split())[:100]
            key = subject.casefold()
            if subject and key not in seen:
                seen.add(key)
                cleaned.append(subject)
        return cleaned

ApplicationStatus = Literal["interested","planning_to_apply","preparing_documents","ready_to_apply","applied","under_review","interview","accepted","rejected","withdrawn"]

class UserProfileUpdate(BaseModel):
    full_name: str | None = Field(default=None, min_length=2, max_length=180)
    country_code: str | None = Field(default=None, min_length=2, max_length=2)
    preferred_language: str | None = Field(default=None, min_length=2, max_length=10)
    phone_number: str | None = Field(default=None, max_length=16)
    nationality_code: str | None = Field(default=None, min_length=2, max_length=2)
    education_level: str | None = Field(default=None, max_length=90)
    institution_name: str | None = Field(default=None, max_length=240)
    graduation_year: int | None = Field(default=None, ge=1950, le=2100)
    field_of_study: str | None = Field(default=None, max_length=180)
    experience_years: float | None = Field(default=None, ge=0, le=80)
    skills: list[str] | None = None
    languages: list[str] | None = None
    preferred_countries: list[str] | None = None
    discovery_preferences: dict[str, Any] | None = None

    @field_validator("phone_number")
    @classmethod
    def validate_phone_number(cls, value: str | None) -> str | None:
        if value is None or not value.strip():
            return None
        cleaned = "".join(value.split())
        if not cleaned.startswith("+") or not cleaned[1:].isdigit() or not 8 <= len(cleaned[1:]) <= 15:
            raise ValueError("Enter a valid international mobile number, including the + country code.")
        return cleaned

    @field_validator("full_name")
    @classmethod
    def clean_full_name(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = " ".join(value.split())
        if len(cleaned) < 2:
            raise ValueError("Enter your full name.")
        return cleaned

class UserProfileResponse(UserProfileUpdate):
    user_id: UUID

class ApplicationCreate(BaseModel):
    opportunity_id: UUID
    status: ApplicationStatus = "interested"
    personal_deadline: datetime | None = None
    notes: str | None = Field(default=None, max_length=5000)

class ApplicationUpdate(BaseModel):
    status: ApplicationStatus | None = None
    personal_deadline: datetime | None = None
    notes: str | None = Field(default=None, max_length=5000)

class ApplicationReminderCreate(BaseModel):
    remind_at: datetime
    message: str = Field(min_length=1, max_length=240)

class SearchAlertCreate(BaseModel):
    query_payload: dict[str, Any]
    frequency: Literal["instant","daily","weekly"] = "daily"

class SearchAlertUpdate(BaseModel):
    is_active: bool

class ApplicationResponse(BaseModel):
    id: UUID
    opportunity_id: UUID
    status: str
    status_source: Literal["student_reported"] = "student_reported"
    personal_deadline: datetime | None = None
    applied_at: datetime | None = None
    notes: str | None = None
    created_at: datetime
    updated_at: datetime
    opportunity: dict[str, Any]

class WorkspaceOverview(BaseModel):
    saved_opportunities: int
    applications: int
    reminders: int
    active_alerts: int
    upcoming_deadlines: int

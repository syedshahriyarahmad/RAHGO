from datetime import datetime
from typing import Any, Literal
from uuid import UUID
from pydantic import BaseModel, Field, field_validator

ApplicationStatus = Literal["interested","planning_to_apply","preparing_documents","applied","under_review","interview","accepted","rejected","withdrawn"]

class UserProfileUpdate(BaseModel):
    full_name: str | None = Field(default=None, min_length=2, max_length=180)
    country_code: str | None = Field(default=None, min_length=2, max_length=2)
    preferred_language: str | None = Field(default=None, min_length=2, max_length=10)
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

class ApplicationResponse(BaseModel):
    id: UUID
    opportunity_id: UUID
    status: str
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

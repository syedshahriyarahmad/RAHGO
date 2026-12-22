from typing import Any
from uuid import UUID
from pydantic import AnyHttpUrl, BaseModel, Field, field_validator


class OrganizationCreate(BaseModel):
    name: str = Field(min_length=2, max_length=240)
    organization_type: str = Field(default="employer", max_length=50)
    country_code: str | None = Field(default=None, min_length=2, max_length=2)
    city: str | None = Field(default=None, max_length=120)
    website_url: AnyHttpUrl
    official_domain: str = Field(min_length=3, max_length=255)

    @field_validator("website_url")
    @classmethod
    def https_website(cls, value: AnyHttpUrl) -> AnyHttpUrl:
        if value.scheme != "https":
            raise ValueError("Organization website must use HTTPS.")
        return value


class OrganizationListingSubmission(BaseModel):
    title: str = Field(min_length=4, max_length=320)
    kind: str = Field(pattern="^(job|internship|scholarship|admission|fellowship|grant|research|competition|conference|volunteering|course|exchange|other)$")
    subcategory: str | None = Field(default=None, max_length=140)
    country_code: str | None = Field(default=None, min_length=2, max_length=2)
    city: str | None = Field(default=None, max_length=140)
    description: str = Field(min_length=30, max_length=20000)
    official_url: AnyHttpUrl
    application_url: AnyHttpUrl | None = None
    deadline_timezone: str | None = Field(default=None, max_length=80)
    deadline: str | None = Field(default=None, max_length=64)
    duration_text: str | None = Field(default=None, max_length=140)
    employment_type: str | None = Field(default=None, max_length=80)
    work_arrangement: str | None = Field(default=None, max_length=40)
    funding_type: str | None = Field(default=None, max_length=80)
    notes_for_admin: str | None = Field(default=None, max_length=5000)


class OrganizationSummary(BaseModel):
    id: UUID
    name: str
    slug: str
    organization_type: str
    country_code: str | None = None
    city: str | None = None
    website_url: str | None = None
    verification_status: str

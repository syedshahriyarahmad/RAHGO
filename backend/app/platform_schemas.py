from __future__ import annotations

from datetime import datetime
from decimal import Decimal
from typing import Any, Literal
from uuid import UUID

from pydantic import BaseModel, EmailStr, Field, HttpUrl


class NewsletterSubscribeRequest(BaseModel):
    email: EmailStr
    consent: bool
    consent_source: str = Field(default="website", max_length=80)


class NewsletterTokenRequest(BaseModel):
    token: str = Field(min_length=20, max_length=256)


class SupportTicketCreate(BaseModel):
    subject: str = Field(min_length=4, max_length=200)
    description: str = Field(min_length=20, max_length=8000)


class SupportTicketStatusUpdate(BaseModel):
    status: Literal["open", "in_progress", "waiting_for_user", "resolved", "closed"]
    priority: Literal["low", "normal", "high", "urgent"] | None = None
    staff_reply: str | None = Field(default=None, max_length=8000)


class WebsitePageUpsert(BaseModel):
    slug: str = Field(min_length=1, max_length=180, pattern="^[a-z0-9]+(?:-[a-z0-9]+)*$")
    title: str = Field(min_length=2, max_length=220)
    body_markdown: str = Field(min_length=1, max_length=100000)
    publication_status: Literal["draft", "published"] = "draft"


class LanguageUpsert(BaseModel):
    code: str = Field(min_length=2, max_length=10, pattern="^[a-z]{2,3}(?:-[A-Z]{2})?$")
    name: str = Field(min_length=2, max_length=100)
    direction: Literal["ltr", "rtl"] = "ltr"
    is_enabled: bool = False


class TranslationUpsert(BaseModel):
    language_code: str = Field(min_length=2, max_length=10)
    translation_key: str = Field(min_length=2, max_length=240)
    translated_text: str = Field(min_length=1, max_length=12000)
    review_status: Literal["draft", "approved", "rejected"] = "draft"


class AdvertisementCreate(BaseModel):
    title: str = Field(min_length=2, max_length=180)
    target_url: HttpUrl
    placement: str = Field(min_length=2, max_length=60)
    sponsor_name: str = Field(min_length=2, max_length=180)
    starts_at: datetime | None = None
    ends_at: datetime | None = None
    status: Literal["draft", "scheduled", "active", "paused", "ended"] = "draft"


class PlanUpsert(BaseModel):
    code: str = Field(min_length=2, max_length=60, pattern="^[a-z0-9_-]+$")
    name: str = Field(min_length=2, max_length=120)
    audience: Literal["user", "organization"]
    amount: Decimal = Field(ge=0, max_digits=12, decimal_places=2)
    currency: str = Field(min_length=3, max_length=3)
    billing_interval: Literal["none", "monthly", "quarterly", "yearly", "one_time"] = "none"
    features: dict[str, Any] = Field(default_factory=dict)
    is_active: bool = False


class PublicPageResponse(BaseModel):
    slug: str
    title: str
    body_markdown: str
    updated_at: datetime


class PublicLanguage(BaseModel):
    code: str
    name: str
    direction: str


class TranslationMap(BaseModel):
    language_code: str
    translations: dict[str, str]


class NewsletterCampaignCreate(BaseModel):
    subject: str = Field(min_length=4, max_length=240)
    body_text: str = Field(min_length=20, max_length=20000)

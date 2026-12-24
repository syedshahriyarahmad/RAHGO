"""Platform content, newsletter, support and billing catalogue APIs.

Public content is limited to explicitly published/reviewed records. Newsletter
subscription uses double opt-in and a separate unsubscribe capability. Billing
catalogue is informational until a payment provider is configured.
"""
from __future__ import annotations

import re
import secrets
from datetime import datetime, timezone
from typing import Any
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, Request
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from .admin_auth_api import current_admin, require_permission
from .auth_api import get_current_user
from .database import get_db
from .models import (
    Advertisement, AdminUser, AuditLog, Invoice, Language, NewsletterCampaign, NewsletterSubscriber, AgentTask,
    Payment, SubscriptionPlan,
    SupportTicket, SystemSetting, Translation, User, WebsitePage,
)
from .platform_schemas import (
    AdvertisementCreate, LanguageUpsert, NewsletterSubscribeRequest,
    NewsletterTokenRequest, PlanUpsert, PublicLanguage, PublicPageResponse,
    SupportTicketCreate, SupportTicketStatusUpdate, TranslationMap,
    TranslationUpsert, WebsitePageUpsert,
    NewsletterCampaignCreate,
)
from .services.auth import AuthError, _as_utc, _send_email, _smtp_config, hash_secret, now_utc

router = APIRouter(prefix="/api/v1", tags=["platform-content"])


def _page_response(row: WebsitePage) -> PublicPageResponse:
    return PublicPageResponse(
        slug=row.slug, title=row.title, body_markdown=row.body_markdown,
        updated_at=row.updated_at,
    )


def _safe_markdown(value: str) -> str:
    # CMS pages are rendered as Markdown by a frontend; reject dangerous raw HTML.
    if re.search(r"<\s*/?\s*(script|iframe|object|embed|style|form|svg|math|video|audio)\b", value, re.I):
        raise HTTPException(status_code=422, detail="Unsafe embedded HTML is not allowed in CMS markdown.")
    return value


def _audit(db: Session, admin: AdminUser, action: str, kind: str, identifier: UUID, request: Request, metadata: dict[str, Any] | None = None):
    db.add(AuditLog(
        actor_type="admin", actor_id=admin.user_id, action=action,
        resource_type=kind, resource_id=identifier,
        ip_address=request.client.host[:45] if request.client else None,
        metadata_json=metadata or {},
    ))


def _newsletter_settings():
    try:
        return _smtp_config()
    except AuthError as exc:
        raise HTTPException(status_code=503, detail="Newsletter email delivery is not configured.") from exc


@router.get("/pages/{slug}", response_model=PublicPageResponse)
def get_public_page(slug: str, db: Session = Depends(get_db)):
    row = db.scalar(select(WebsitePage).where(
        WebsitePage.slug == slug,
        WebsitePage.publication_status == "published",
    ))
    if row is None:
        raise HTTPException(status_code=404, detail="Published page not found.")
    return _page_response(row)


@router.get("/languages", response_model=list[PublicLanguage])
def list_public_languages(db: Session = Depends(get_db)):
    rows = db.scalars(select(Language).where(Language.is_enabled.is_(True)).order_by(Language.name)).all()
    return [PublicLanguage(code=row.code, name=row.name, direction=row.direction) for row in rows]


@router.get("/translations/{language_code}", response_model=TranslationMap)
def get_reviewed_translations(language_code: str, db: Session = Depends(get_db)):
    language = db.get(Language, language_code)
    if language is None or not language.is_enabled:
        raise HTTPException(status_code=404, detail="Language is not enabled.")
    rows = db.scalars(select(Translation).where(
        Translation.language_code == language_code,
        Translation.review_status == "approved",
    )).all()
    return TranslationMap(language_code=language_code, translations={row.translation_key: row.translated_text for row in rows})


@router.get("/advertisements")
def list_public_advertisements(
    placement: str | None = None,
    db: Session = Depends(get_db),
):
    now = now_utc()
    query = select(Advertisement).where(Advertisement.status == "active")
    query = query.where((Advertisement.starts_at.is_(None)) | (Advertisement.starts_at <= now))
    query = query.where((Advertisement.ends_at.is_(None)) | (Advertisement.ends_at > now))
    if placement:
        query = query.where(Advertisement.placement == placement)
    rows = db.scalars(query.order_by(Advertisement.created_at.desc()).limit(20)).all()
    return {"items": [
        {"id": str(row.id), "title": row.title, "target_url": row.target_url,
         "placement": row.placement, "sponsor_name": row.sponsor_name}
        for row in rows
    ]}


@router.get("/plans")
def list_public_plans(db: Session = Depends(get_db)):
    from .models import SubscriptionPlan
    rows = db.scalars(select(SubscriptionPlan).where(SubscriptionPlan.is_active.is_(True)).order_by(SubscriptionPlan.amount)).all()
    return {"items": [
        {"code": row.code, "name": row.name, "audience": row.audience,
         "amount": str(row.amount), "currency": row.currency,
         "billing_interval": row.billing_interval, "features": row.features or {}}
        for row in rows
    ], "checkout_enabled": False, "notice": "Plan information is displayed for reference. Checkout is unavailable until a supported payment provider and signed webhook credentials are configured."}


@router.post("/newsletter/subscribe", status_code=202)
def newsletter_subscribe(payload: NewsletterSubscribeRequest, request: Request, db: Session = Depends(get_db)):
    if not payload.consent:
        raise HTTPException(status_code=422, detail="Explicit newsletter consent is required.")
    config = _newsletter_settings()
    email = str(payload.email).strip().lower()
    row = db.scalar(select(NewsletterSubscriber).where(NewsletterSubscriber.email == email))
    if row and row.verified_at and row.unsubscribed_at is None:
        return {"message": "If the address can be subscribed, a confirmation email has been sent."}

    raw_confirm = secrets.token_urlsafe(32)
    raw_unsubscribe = secrets.token_urlsafe(32)
    now = now_utc()
    if row is None:
        row = NewsletterSubscriber(
            email=email,
            consent_at=now,
            consent_source=payload.consent_source,
        )
        db.add(row)
    else:
        row.consent_at = now
        row.consent_source = payload.consent_source
        row.unsubscribed_at = None
        row.verified_at = None

    row.confirm_token_hash = hash_secret(raw_confirm)
    row.confirm_expires_at = now + __import__("datetime").timedelta(hours=24)
    row.unsubscribe_token_hash = hash_secret(raw_unsubscribe)
    db.flush()

    confirm_url = f'{config["app_url"]}/newsletter/confirm?token={raw_confirm}'
    unsubscribe_url = f'{config["app_url"]}/newsletter/unsubscribe?token={raw_unsubscribe}'
    try:
        _send_email(
            email,
            "Confirm your RAHGO newsletter subscription",
            "Please confirm your subscription by opening this one-time link:\n\n"
            f"{confirm_url}\n\nThe link expires in 24 hours.\n\n"
            "You can unsubscribe at any time using this link:\n"
            f"{unsubscribe_url}\n",
        )
    except AuthError as exc:
        db.rollback()
        raise HTTPException(status_code=503, detail="Newsletter email delivery is not available.") from exc
    db.commit()
    return {"message": "If the address can be subscribed, a confirmation email has been sent."}


@router.post("/newsletter/confirm")
def newsletter_confirm(payload: NewsletterTokenRequest, db: Session = Depends(get_db)):
    row = db.scalar(select(NewsletterSubscriber).where(NewsletterSubscriber.confirm_token_hash == hash_secret(payload.token)))
    if row is None or row.confirm_expires_at is None or _as_utc(row.confirm_expires_at) <= now_utc():
        raise HTTPException(status_code=400, detail="Confirmation link is invalid or expired.")
    row.verified_at = now_utc()
    row.confirm_token_hash = None
    row.confirm_expires_at = None
    db.commit()
    return {"confirmed": True, "message": "Newsletter subscription confirmed."}


@router.post("/newsletter/unsubscribe")
def newsletter_unsubscribe(payload: NewsletterTokenRequest, db: Session = Depends(get_db)):
    row = db.scalar(select(NewsletterSubscriber).where(NewsletterSubscriber.unsubscribe_token_hash == hash_secret(payload.token)))
    if row is None:
        raise HTTPException(status_code=404, detail="Unsubscribe link is invalid.")
    row.unsubscribed_at = now_utc()
    row.confirm_token_hash = None
    row.confirm_expires_at = None
    db.commit()
    return {"unsubscribed": True, "message": "You have been unsubscribed."}


@router.post("/support/tickets", status_code=201)
def create_support_ticket(
    payload: SupportTicketCreate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    row = SupportTicket(
        user_id=user.id,
        subject=payload.subject.strip(),
        description=payload.description.strip(),
        status="open",
        priority="normal",
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return {"id": str(row.id), "status": row.status, "created_at": row.created_at.isoformat()}


@router.get("/support/tickets")
def list_my_support_tickets(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    rows = db.scalars(select(SupportTicket).where(SupportTicket.user_id == user.id).order_by(SupportTicket.created_at.desc())).all()
    return {"items": [
        {"id": str(row.id), "subject": row.subject, "description": row.description,
         "status": row.status, "priority": row.priority,
         "created_at": row.created_at.isoformat(), "updated_at": row.updated_at.isoformat()}
        for row in rows
    ]}


@router.get("/admin/pages")
def admin_list_pages(admin: AdminUser = Depends(require_permission("cms.read")), db: Session = Depends(get_db)):
    rows = db.scalars(select(WebsitePage).order_by(WebsitePage.updated_at.desc())).all()
    return {"items": [
        {"id": str(row.id), "slug": row.slug, "title": row.title,
         "publication_status": row.publication_status, "updated_at": row.updated_at.isoformat()}
        for row in rows
    ]}


@router.post("/admin/pages", status_code=201)
def admin_create_page(payload: WebsitePageUpsert, request: Request, admin: AdminUser = Depends(require_permission("cms.write")), db: Session = Depends(get_db)):
    if db.scalar(select(WebsitePage.id).where(WebsitePage.slug == payload.slug)):
        raise HTTPException(status_code=409, detail="Page slug already exists.")
    body = _safe_markdown(payload.body_markdown)
    row = WebsitePage(slug=payload.slug, title=payload.title.strip(), body_markdown=body, publication_status="draft")
    db.add(row)
    db.flush()
    _audit(db, admin, "cms.page.create", "website_page", row.id, request)
    db.commit()
    return {"id": str(row.id), "slug": row.slug, "publication_status": row.publication_status}


@router.patch("/admin/pages/{page_id}")
def admin_update_page(page_id: UUID, payload: WebsitePageUpsert, request: Request, admin: AdminUser = Depends(require_permission("cms.write")), db: Session = Depends(get_db)):
    row = db.get(WebsitePage, page_id)
    if row is None:
        raise HTTPException(status_code=404, detail="CMS page not found.")
    if row.slug != payload.slug and db.scalar(select(WebsitePage.id).where(WebsitePage.slug == payload.slug)):
        raise HTTPException(status_code=409, detail="Page slug already exists.")
    row.slug = payload.slug
    row.title = payload.title.strip()
    row.body_markdown = _safe_markdown(payload.body_markdown)
    row.publication_status = "draft"  # Content edits always return to review before republishing.
    _audit(db, admin, "cms.page.update", "website_page", row.id, request)
    db.commit()
    return {"id": str(row.id), "slug": row.slug, "publication_status": row.publication_status}


@router.post("/admin/pages/{page_id}/publish")
def admin_publish_page(page_id: UUID, request: Request, admin: AdminUser = Depends(require_permission("cms.publish")), db: Session = Depends(get_db)):
    row = db.get(WebsitePage, page_id)
    if row is None:
        raise HTTPException(status_code=404, detail="CMS page not found.")
    row.publication_status = "published"
    _audit(db, admin, "cms.page.publish", "website_page", row.id, request)
    db.commit()
    return {"id": str(row.id), "publication_status": row.publication_status}


@router.delete("/admin/pages/{page_id}")
def admin_delete_page(page_id: UUID, request: Request, admin: AdminUser = Depends(require_permission("cms.write")), db: Session = Depends(get_db)):
    row = db.get(WebsitePage, page_id)
    if row is None:
        raise HTTPException(status_code=404, detail="CMS page not found.")
    _audit(db, admin, "cms.page.delete", "website_page", row.id, request)
    db.delete(row)
    db.commit()
    return {"deleted": True}


@router.get("/admin/languages")
def admin_list_languages(admin: AdminUser = Depends(require_permission("languages.read")), db: Session = Depends(get_db)):
    rows = db.scalars(select(Language).order_by(Language.name)).all()
    return {"items": [{"code":row.code,"name":row.name,"direction":row.direction,"is_enabled":row.is_enabled} for row in rows]}


@router.put("/admin/languages/{code}")
def admin_upsert_language(code: str, payload: LanguageUpsert, request: Request, admin: AdminUser = Depends(require_permission("languages.manage")), db: Session = Depends(get_db)):
    if code != payload.code:
        raise HTTPException(status_code=422, detail="Language code in the URL and body must match.")
    row = db.get(Language, code)
    if row is None:
        row = Language(code=code, name=payload.name, direction=payload.direction, is_enabled=payload.is_enabled)
        db.add(row)
    else:
        row.name = payload.name
        row.direction = payload.direction
        row.is_enabled = payload.is_enabled
    _audit(db, admin, "language.upsert", "language", UUID(int=0), request, {"code":code,"enabled":payload.is_enabled})
    db.commit()
    return {"code":row.code,"name":row.name,"direction":row.direction,"is_enabled":row.is_enabled}


@router.get("/admin/translations")
def admin_list_translations(language_code: str | None = None, status: str | None = None, admin: AdminUser = Depends(require_permission("languages.read")), db: Session = Depends(get_db)):
    query = select(Translation)
    if language_code: query = query.where(Translation.language_code == language_code)
    if status: query = query.where(Translation.review_status == status)
    rows = db.scalars(query.order_by(Translation.language_code,Translation.translation_key).limit(1000)).all()
    return {"items":[{"id":str(row.id),"language_code":row.language_code,"translation_key":row.translation_key,"translated_text":row.translated_text,"review_status":row.review_status} for row in rows]}


@router.put("/admin/translations")
def admin_upsert_translation(payload: TranslationUpsert, request: Request, admin: AdminUser = Depends(require_permission("languages.manage")), db: Session = Depends(get_db)):
    language = db.get(Language, payload.language_code)
    if language is None:
        raise HTTPException(status_code=422, detail="Create the language before adding translations.")
    row = db.scalar(select(Translation).where(Translation.language_code == payload.language_code, Translation.translation_key == payload.translation_key))
    if row is None:
        row = Translation(language_code=payload.language_code, translation_key=payload.translation_key, translated_text=payload.translated_text, review_status="draft")
        db.add(row)
    else:
        row.translated_text = payload.translated_text
        row.review_status = "draft"
    _audit(db, admin, "translation.upsert", "translation", row.id if row.id else UUID(int=0), request, {"language_code":payload.language_code,"key":payload.translation_key})
    db.commit()
    return {"language_code":row.language_code,"translation_key":row.translation_key,"review_status":row.review_status}


@router.post("/admin/translations/{translation_id}/approve")
def admin_approve_translation(translation_id: UUID, request: Request, admin: AdminUser = Depends(require_permission("languages.manage")), db: Session = Depends(get_db)):
    row = db.get(Translation, translation_id)
    if row is None:
        raise HTTPException(status_code=404, detail="Translation not found.")
    row.review_status = "approved"
    _audit(db, admin, "translation.approve", "translation", row.id, request)
    db.commit()
    return {"id":str(row.id),"review_status":row.review_status}


@router.get("/admin/advertisements")
def admin_list_advertisements(admin: AdminUser = Depends(require_permission("advertising.read")), db: Session = Depends(get_db)):
    rows = db.scalars(select(Advertisement).order_by(Advertisement.created_at.desc()).limit(300)).all()
    return {"items":[{"id":str(row.id),"title":row.title,"target_url":row.target_url,"placement":row.placement,"sponsor_name":row.sponsor_name,"status":row.status,"starts_at":row.starts_at.isoformat() if row.starts_at else None,"ends_at":row.ends_at.isoformat() if row.ends_at else None} for row in rows]}


@router.post("/admin/advertisements", status_code=201)
def admin_create_advertisement(payload: AdvertisementCreate, request: Request, admin: AdminUser = Depends(require_permission("advertising.manage")), db: Session = Depends(get_db)):
    row = Advertisement(title=payload.title,target_url=str(payload.target_url),placement=payload.placement,sponsor_name=payload.sponsor_name,starts_at=payload.starts_at,ends_at=payload.ends_at,status="draft")
    db.add(row);db.flush()
    _audit(db,admin,"advertisement.create","advertisement",row.id,request)
    db.commit()
    return {"id":str(row.id),"status":row.status}


@router.patch("/admin/advertisements/{advertisement_id}")
def admin_update_advertisement(advertisement_id: UUID,payload: AdvertisementCreate,request: Request,admin: AdminUser=Depends(require_permission("advertising.manage")),db: Session=Depends(get_db)):
    row=db.get(Advertisement,advertisement_id)
    if row is None: raise HTTPException(status_code=404,detail="Advertisement not found.")
    row.title=payload.title;row.target_url=str(payload.target_url);row.placement=payload.placement;row.sponsor_name=payload.sponsor_name
    row.starts_at=payload.starts_at;row.ends_at=payload.ends_at;row.status=payload.status
    _audit(db,admin,"advertisement.update","advertisement",row.id,request)
    db.commit()
    return {"id":str(row.id),"status":row.status}


@router.get("/admin/support/tickets")
def admin_list_support_tickets(status: str | None = None,admin: AdminUser=Depends(require_permission("support.read")),db: Session=Depends(get_db)):
    query=select(SupportTicket)
    if status:query=query.where(SupportTicket.status==status)
    rows=db.scalars(query.order_by(SupportTicket.created_at.desc()).limit(300)).all()
    return {"items":[{"id":str(row.id),"user_id":str(row.user_id) if row.user_id else None,"subject":row.subject,"description":row.description,"status":row.status,"priority":row.priority,"created_at":row.created_at.isoformat()} for row in rows]}


@router.patch("/admin/support/tickets/{ticket_id}")
def admin_update_support_ticket(ticket_id: UUID,payload: SupportTicketStatusUpdate,request: Request,admin: AdminUser=Depends(require_permission("support.update")),db: Session=Depends(get_db)):
    row=db.get(SupportTicket,ticket_id)
    if row is None:raise HTTPException(status_code=404,detail="Support ticket not found.")
    row.status=payload.status
    if payload.priority is not None:row.priority=payload.priority
    _audit(db,admin,"support.ticket.update","support_ticket",row.id,request,{"status":row.status,"priority":row.priority,"reply":bool(payload.staff_reply)})
    if payload.staff_reply and row.user_id:
        from .models import Notification
        db.add(Notification(user_id=row.user_id,notification_type="support_reply",title="RAHGO support replied",body=payload.staff_reply,data={"ticket_id":str(row.id)}))
    db.commit()
    return {"id":str(row.id),"status":row.status,"priority":row.priority}


@router.get("/admin/billing/plans")
def admin_list_plans(admin: AdminUser=Depends(require_permission("billing.read")),db: Session=Depends(get_db)):
    from .models import SubscriptionPlan
    rows=db.scalars(select(SubscriptionPlan).order_by(SubscriptionPlan.audience,SubscriptionPlan.amount)).all()
    return {"items":[{"id":str(row.id),"code":row.code,"name":row.name,"audience":row.audience,"amount":str(row.amount),"currency":row.currency,"billing_interval":row.billing_interval,"features":row.features or {},"is_active":row.is_active} for row in rows]}


@router.put("/admin/billing/plans/{code}")
def admin_upsert_plan(code: str,payload: PlanUpsert,request: Request,admin: AdminUser=Depends(require_permission("billing.plans.manage")),db: Session=Depends(get_db)):
    from .models import SubscriptionPlan
    if code != payload.code:
        raise HTTPException(status_code=422,detail="Plan code does not match URL.")
    row=db.scalar(select(SubscriptionPlan).where(SubscriptionPlan.code==code))
    if row is None:
        row=SubscriptionPlan(code=code,name=payload.name,audience=payload.audience,amount=payload.amount,currency=payload.currency.upper(),billing_interval=payload.billing_interval,features=payload.features,is_active=payload.is_active)
        db.add(row)
    else:
        row.name=payload.name;row.audience=payload.audience;row.amount=payload.amount;row.currency=payload.currency.upper();row.billing_interval=payload.billing_interval;row.features=payload.features;row.is_active=payload.is_active
    _audit(db,admin,"billing.plan.upsert","subscription_plan",row.id if row.id else UUID(int=0),request,{"code":code,"active":payload.is_active})
    db.commit()
    return {"code":row.code,"is_active":row.is_active}


@router.get("/admin/billing/payments")
def admin_list_payments(status: str | None = None,admin: AdminUser=Depends(require_permission("billing.read")),db: Session=Depends(get_db)):
    query=select(Payment)
    if status: query=query.where(Payment.status==status)
    rows=db.scalars(query.order_by(Payment.created_at.desc()).limit(500)).all()
    return {"items":[{"id":str(row.id),"provider":row.provider,"amount":str(row.amount),"currency":row.currency,"status":row.status,"paid_at":row.paid_at.isoformat() if row.paid_at else None} for row in rows]}


@router.get("/admin/newsletter/subscribers")
def admin_list_newsletter_subscribers(
    admin: AdminUser = Depends(require_permission("newsletter.read")),
    db: Session = Depends(get_db),
):
    rows = db.scalars(select(NewsletterSubscriber).order_by(NewsletterSubscriber.consent_at.desc()).limit(1000)).all()
    return {
        "items": [{
            "id": str(row.id),
            "email": row.email,
            "consent_at": row.consent_at.isoformat(),
            "consent_source": row.consent_source,
            "verified_at": row.verified_at.isoformat() if row.verified_at else None,
            "unsubscribed_at": row.unsubscribed_at.isoformat() if row.unsubscribed_at else None,
        } for row in rows],
        "total": len(rows),
        "confirmed": sum(1 for row in rows if row.verified_at and row.unsubscribed_at is None),
    }


@router.get("/admin/newsletter/campaigns")
def admin_list_newsletter_campaigns(
    admin: AdminUser = Depends(require_permission("newsletter.read")),
    db: Session = Depends(get_db),
):
    rows = db.scalars(select(NewsletterCampaign).order_by(NewsletterCampaign.created_at.desc()).limit(200)).all()
    return {"items": [{
        "id": str(row.id),
        "subject": row.subject,
        "status": row.status,
        "queued_at": row.queued_at.isoformat() if row.queued_at else None,
        "completed_at": row.completed_at.isoformat() if row.completed_at else None,
        "recipient_count": row.recipient_count,
        "sent_count": row.sent_count,
        "failed_count": row.failed_count,
    } for row in rows]}


@router.post("/admin/newsletter/campaigns", status_code=202)
def admin_queue_newsletter_campaign(
    payload: NewsletterCampaignCreate,
    request: Request,
    admin: AdminUser = Depends(require_permission("newsletter.manage")),
    db: Session = Depends(get_db),
):
    now = now_utc()
    confirmed = db.scalar(select(func.count()).select_from(NewsletterSubscriber).where(
        NewsletterSubscriber.verified_at.is_not(None),
        NewsletterSubscriber.unsubscribed_at.is_(None),
    )) or 0
    if confirmed == 0:
        raise HTTPException(status_code=409, detail="There are no confirmed, active newsletter subscribers.")
    campaign = NewsletterCampaign(
        subject=payload.subject.strip(),
        body_text=payload.body_text.strip(),
        status="queued",
        queued_at=now,
        recipient_count=confirmed,
        created_by_admin_id=admin.id,
    )
    db.add(campaign)
    db.flush()
    db.add(AgentTask(
        agent_id="newsletter-delivery",
        task_type="newsletter_campaign",
        status="queued",
        input_payload={"campaign_id": str(campaign.id)},
        created_by_admin_id=admin.id,
    ))
    _audit(db, admin, "newsletter.campaign.queue", "newsletter_campaign", campaign.id, request, {"recipient_count": confirmed})
    db.commit()
    return {"id": str(campaign.id), "status": campaign.status, "recipient_count": confirmed, "message": "Campaign queued for confirmed subscribers."}

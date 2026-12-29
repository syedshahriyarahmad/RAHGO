from __future__ import annotations

from urllib.parse import parse_qs, urlparse
from uuid import UUID

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, select
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

from app.auth_api import get_current_user
from app.database import get_db
from app.admin_auth_api import current_admin
from app.main import app
from app.models import (
    Advertisement, AdminPermission, AdminRole, AdminRolePermission, AdminUser, AdminUserRole, AgentTask, Base, Language, NewsletterCampaign, NewsletterSubscriber, SupportTicket,
    Translation, User, WebsitePage,
)


def build_client(monkeypatch):
    engine=create_engine("sqlite+pysqlite:///:memory:",connect_args={"check_same_thread":False},poolclass=StaticPool)
    Base.metadata.create_all(engine)
    db=Session(engine)
    user=User(full_name="Content User",email="content@example.test",password_hash="hash",account_status="active")
    other=User(full_name="Other User",email="other-content@example.test",password_hash="hash",account_status="active")
    db.add_all([user,other]);db.commit()
    def override_db():
        yield db
    app.dependency_overrides[get_db]=override_db
    app.dependency_overrides[get_current_user]=lambda:user
    monkeypatch.setenv("SMTP_HOST","smtp.example.test")
    monkeypatch.setenv("SMTP_PORT","587")
    monkeypatch.setenv("SMTP_FROM","updates@rahgo.test")
    monkeypatch.setenv("SMTP_USERNAME","test-smtp-user")
    monkeypatch.setenv("SMTP_PASSWORD","test-smtp-password")
    monkeypatch.setenv("RAHGO_PUBLIC_APP_URL","https://rahgo.test")
    monkeypatch.setenv("RAHGO_RATE_LIMIT_SECRET","n"*48)
    sent=[]
    monkeypatch.setattr("app.platform_api._send_email",lambda to,subject,body:sent.append((to,subject,body)))
    return TestClient(app,base_url="https://rahgo.test"),db,user,other,sent


def teardown(client,db):
    client.close();db.close();app.dependency_overrides.clear()


def test_public_cms_hides_draft_pages_and_serves_published_markdown(monkeypatch):
    client,db,user,other,sent=build_client(monkeypatch)
    try:
        db.add_all([
            WebsitePage(slug="about",title="About RAHGO",body_markdown="# About\nPublic information",publication_status="published"),
            WebsitePage(slug="draft-policy",title="Draft policy",body_markdown="Not approved",publication_status="draft"),
        ])
        db.commit()
        response=client.get("/api/v1/pages/about")
        assert response.status_code==200
        assert response.json()["title"]=="About RAHGO"
        assert client.get("/api/v1/pages/draft-policy").status_code==404
    finally:
        teardown(client,db)


def test_public_languages_and_translations_require_enabled_and_approved(monkeypatch):
    client,db,user,other,sent=build_client(monkeypatch)
    try:
        db.add_all([
            Language(code="ur",name="Urdu",direction="rtl",is_enabled=True),
            Language(code="ar",name="Arabic",direction="rtl",is_enabled=False),
        ])
        db.flush()
        db.add_all([
            Translation(language_code="ur",translation_key="nav.home",translated_text="Home translated",review_status="approved"),
            Translation(language_code="ur",translation_key="nav.jobs",translated_text="Unreviewed text",review_status="draft"),
        ])
        db.commit()
        assert [row["code"] for row in client.get("/api/v1/languages").json()]==["ur"]
        response=client.get("/api/v1/translations/ur")
        assert response.status_code==200
        assert response.json()["translations"]=={"nav.home":"Home translated"}
        assert client.get("/api/v1/translations/ar").status_code==404
    finally:
        teardown(client,db)


def test_newsletter_double_opt_in_and_unsubscribe(monkeypatch):
    client,db,user,other,sent=build_client(monkeypatch)
    try:
        rejected=client.post("/api/v1/newsletter/subscribe",json={"email":"subscriber@example.com","consent":False})
        assert rejected.status_code==422
        accepted=client.post("/api/v1/newsletter/subscribe",json={"email":"subscriber@example.com","consent":True})
        assert accepted.status_code==202, accepted.json()
        row=db.scalar(select(NewsletterSubscriber).where(NewsletterSubscriber.email=="subscriber@example.com"))
        assert row is not None and row.verified_at is None
        assert sent
        confirm_url=next(line.strip() for line in sent[0][2].splitlines() if "/newsletter/confirm?" in line)
        confirm_token=parse_qs(urlparse(confirm_url).query)["token"][0]
        verified=client.post("/api/v1/newsletter/confirm",json={"token":confirm_token})
        assert verified.status_code==200
        assert row.verified_at is not None
        unsubscribe_url=next(line.strip() for line in sent[0][2].splitlines() if "/newsletter/unsubscribe?" in line)
        unsubscribe_token=parse_qs(urlparse(unsubscribe_url).query)["token"][0]
        result=client.post("/api/v1/newsletter/unsubscribe",json={"token":unsubscribe_token})
        assert result.status_code==200
        assert row.unsubscribed_at is not None
        assert row.confirm_token_hash is None
    finally:
        teardown(client,db)


def test_support_tickets_are_private_to_their_account(monkeypatch):
    client,db,user,other,sent=build_client(monkeypatch)
    try:
        created=client.post("/api/v1/support/tickets",json={"subject":"Help with my application","description":"I need assistance with tracking an application status in my own dashboard."})
        assert created.status_code==201
        record=db.scalar(select(SupportTicket).where(SupportTicket.id==UUID(created.json()["id"])))
        assert record.user_id==user.id
        app.dependency_overrides[get_current_user]=lambda:other
        response=client.get("/api/v1/support/tickets")
        assert response.status_code==200 and response.json()["items"]==[]
    finally:
        teardown(client,db)


def test_public_advertisement_only_returns_active_in_date_window(monkeypatch):
    from datetime import datetime, timedelta, timezone
    client,db,user,other,sent=build_client(monkeypatch)
    try:
        now=datetime.now(timezone.utc)
        db.add_all([
            Advertisement(title="Current sponsor",target_url="https://sponsor.example.test",placement="home",sponsor_name="Sponsor",starts_at=now-timedelta(days=1),ends_at=now+timedelta(days=1),status="active"),
            Advertisement(title="Draft sponsor",target_url="https://draft.example.test",placement="home",sponsor_name="Draft",status="draft"),
            Advertisement(title="Expired sponsor",target_url="https://old.example.test",placement="home",sponsor_name="Old",ends_at=now-timedelta(days=1),status="active"),
        ])
        db.commit()
        response=client.get("/api/v1/advertisements?placement=home")
        assert response.status_code==200
        assert [row["title"] for row in response.json()["items"]]==["Current sponsor"]
    finally:
        teardown(client,db)


def test_admin_campaign_only_queues_for_confirmed_active_subscribers(monkeypatch):
    from datetime import datetime, timezone
    client,db,user,other,sent=build_client(monkeypatch)
    try:
        admin=AdminUser(user_id=user.id,status="active",mfa_enabled=True)
        role=AdminRole(name="NEWSLETTER_ADMIN")
        db.add_all([admin,role]);db.flush()
        permission=AdminPermission(permission_key="newsletter.manage")
        db.add(permission);db.flush()
        db.add_all([
            AdminUserRole(admin_user_id=admin.id,role_id=role.id),
            AdminRolePermission(role_id=role.id,permission_id=permission.id),
            NewsletterSubscriber(email="confirmed@example.com",consent_at=datetime.now(timezone.utc),verified_at=datetime.now(timezone.utc),consent_source="website",unsubscribe_token_hash="old-token"),
            NewsletterSubscriber(email="pending@example.com",consent_at=datetime.now(timezone.utc),verified_at=None,consent_source="website"),
            NewsletterSubscriber(email="unsubscribed@example.com",consent_at=datetime.now(timezone.utc),verified_at=datetime.now(timezone.utc),unsubscribed_at=datetime.now(timezone.utc),consent_source="website"),
        ])
        db.commit()
        app.dependency_overrides[current_admin]=lambda:admin
        response=client.post("/api/v1/admin/newsletter/campaigns",json={
            "subject":"New RAHGO opportunities",
            "body_text":"This is a test newsletter with links to the official opportunity listings."
        })
        assert response.status_code==202,response.json()
        assert response.json()["recipient_count"]==1
        campaign=db.query(NewsletterCampaign).one()
        task=db.query(AgentTask).filter_by(task_type="newsletter_campaign").one()
        assert campaign.status=="queued"
        assert campaign.recipient_count==1
        assert task.status=="queued"
        db.query(AdminRolePermission).filter_by(role_id=role.id, permission_id=permission.id).delete()
        db.commit()
        blocked=client.post("/api/v1/admin/newsletter/campaigns",json={
            "subject":"Another campaign",
            "body_text":"A second newsletter campaign content example with enough text."
        })
        assert blocked.status_code==403
    finally:
        teardown(client,db)


def test_openapi_schema_resolves_platform_request_models():
    client = TestClient(app, base_url="https://rahgo.test")
    try:
        response = client.get("/openapi.json")
        assert response.status_code == 200, response.text
        schema = response.json()
        assert "WebsitePageUpsert" in schema.get("components", {}).get("schemas", {})
    finally:
        client.close()

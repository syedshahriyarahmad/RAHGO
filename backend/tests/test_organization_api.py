from fastapi.testclient import TestClient
from sqlalchemy import create_engine, select
from sqlalchemy.orm import Session
from uuid import UUID
from sqlalchemy.pool import StaticPool

from app.auth_api import get_current_user
from app.database import get_db
from app.main import app
from app.models import Base, Opportunity, Organization, PublishingReview, Source, User


def client_for_org_tests():
    engine=create_engine("sqlite+pysqlite:///:memory:",connect_args={"check_same_thread":False},poolclass=StaticPool)
    Base.metadata.create_all(engine)
    db=Session(engine)
    owner=User(full_name="Org Owner",email="owner@example.test",password_hash="hash",account_status="active")
    other=User(full_name="Other",email="other@example.test",password_hash="hash",account_status="active")
    db.add_all([owner,other]);db.commit()
    def override_db():
        yield db
    app.dependency_overrides[get_db]=override_db
    app.dependency_overrides[get_current_user]=lambda: owner
    return TestClient(app),db,owner,other


def teardown(client,db):
    client.close();db.close();app.dependency_overrides.clear()


def test_organization_registration_waits_for_domain_review():
    client,db,owner,other=client_for_org_tests()
    try:
        response=client.post("/api/v1/organizations",json={
            "name":"Example Research Institute",
            "organization_type":"employer",
            "country_code":None,
            "city":"Islamabad",
            "website_url":"https://example.org/",
            "official_domain":"example.org"
        })
        assert response.status_code==201
        body=response.json()
        assert body["verification_status"]=="pending"
        organization=db.scalar(select(Organization).where(Organization.id==UUID(body["id"])))
        assert organization is not None
        assert organization.official_domain=="example.org"
    finally:
        teardown(client,db)


def test_organization_listing_enters_private_review_queue():
    client,db,owner,other=client_for_org_tests()
    try:
        registration=client.post("/api/v1/organizations",json={
            "name":"Example Research Institute","organization_type":"employer",
            "website_url":"https://example.org/","official_domain":"example.org"
        })
        organization_id=registration.json()["id"]
        submitted=client.post(f"/api/v1/organizations/{organization_id}/listings",json={
            "title":"Research Assistant Opening",
            "kind":"job",
            "description":"A research assistant opening with detailed duties and eligibility requirements for applicants.",
            "official_url":"https://example.org/careers/research-assistant",
            "application_url":"https://example.org/apply/research-assistant",
            "deadline":"2027-01-15T23:59:00Z",
            "deadline_timezone":"UTC"
        })
        assert submitted.status_code==202
        body=submitted.json()
        assert body["publication_status"]=="pending_review"
        opportunity=db.scalar(select(Opportunity).where(Opportunity.id==UUID(body["opportunity_id"])))
        assert opportunity.publication_status=="pending_review"
        assert opportunity.verification_status=="unverified"
        assert db.scalar(select(Source).where(Source.id==opportunity.source_id)).approval_status=="pending_review"
        assert db.scalar(select(PublishingReview).where(PublishingReview.opportunity_id==opportunity.id)).status=="pending_review"
    finally:
        teardown(client,db)


def test_user_cannot_submit_listing_to_another_organizations_account():
    client,db,owner,other=client_for_org_tests()
    try:
        registration=client.post("/api/v1/organizations",json={
            "name":"Example Research Institute","organization_type":"employer",
            "website_url":"https://example.org/","official_domain":"example.org"
        })
        organization_id=registration.json()["id"]
        app.dependency_overrides[get_current_user]=lambda: other
        response=client.post(f"/api/v1/organizations/{organization_id}/listings",json={
            "title":"Research Assistant Opening","kind":"job",
            "description":"A research assistant opening with detailed duties and eligibility requirements for applicants.",
            "official_url":"https://example.org/careers/research-assistant"
        })
        assert response.status_code==404
    finally:
        teardown(client,db)

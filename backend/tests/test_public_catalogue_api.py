from __future__ import annotations

from uuid import uuid4

import pytest
from fastapi import HTTPException
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

from app.auth_api import get_current_user
from app.database import get_db
from app.models import Base

from app.api import _catalogue_public_query, _public_catalogue_opportunity
from app.main import app
from app.schemas import SearchFilters


def _unauthenticated_client():
    engine = create_engine(
        "sqlite+pysqlite:///:memory:",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    Base.metadata.create_all(engine)
    db = Session(engine)

    def override_db():
        yield db

    app.dependency_overrides[get_db] = override_db
    return TestClient(app), db, engine


def test_public_opportunity_preview_does_not_expose_full_details():
    identifier = uuid4()
    opportunity = _public_catalogue_opportunity({
        "id": identifier,
        "slug": "verified-internship",
        "title": "Verified Internship",
        "kind": "internship",
        "provider_name": "Official Provider",
        "country_code": "DE",
        "location_text": "Berlin, Germany",
        "description": "A source-backed opportunity.",
        "eligibility_summary": "Open to international applicants.",
        "benefits": ["Monthly stipend"],
        "deadline": None,
        "deadline_timezone": None,
        "official_url": "https://provider.example/apply",
        "source_url": "https://provider.example/opportunity",
        "last_checked_at": None,
        "last_verified_at": "2026-12-28T10:00:00+00:00",
        "required_documents": ["CV", "Transcript"],
        "application_url": "https://provider.example/apply-now",
        "verification_status": "verified",
    })

    assert opportunity.id == identifier
    assert opportunity.kind == "internship"
    assert opportunity.location_text == "Berlin, Germany"
    assert opportunity.description == "A source-backed opportunity."
    assert opportunity.eligibility_summary is None
    assert opportunity.benefits is None
    assert opportunity.application_fee_status == "unknown"
    assert opportunity.compensation_status == "unknown"
    assert opportunity.official_url == "https://provider.example/apply"
    assert opportunity.original_source_url == "https://provider.example/opportunity"
    assert opportunity.required_documents is None
    assert opportunity.application_url is None
    assert opportunity.last_verified_at is None
    assert opportunity.verification_status == "verified"



def test_full_opportunity_detail_endpoint_requires_an_active_session():
    client, db, engine = _unauthenticated_client()
    try:
        response = client.get("/api/v1/opportunities/verified-internship")
        assert response.status_code == 401
        assert response.json()["detail"] == "Authentication required."
    finally:
        client.close()
        db.close()
        engine.dispose()
        app.dependency_overrides.clear()


def test_admission_programme_details_require_an_active_session():
    client, db, engine = _unauthenticated_client()
    try:
        response = client.get("/api/v1/programmes")
        assert response.status_code == 401
        assert response.json()["detail"] == "Authentication required."
    finally:
        client.close()
        db.close()
        engine.dispose()
        app.dependency_overrides.clear()


def test_university_admission_details_require_an_active_session():
    client, db, engine = _unauthenticated_client()
    try:
        response = client.get("/api/v1/universities/verified-university")
        assert response.status_code == 401
        assert response.json()["detail"] == "Authentication required."
    finally:
        client.close()
        db.close()
        engine.dispose()
        app.dependency_overrides.clear()


def test_public_catalogue_query_requires_official_and_source_urls():
    where, params = _catalogue_public_query(SearchFilters(q="research", kind="internship", country="DE", city="Berlin"))

    assert "official_url IS NOT NULL" in where
    assert "source_url IS NOT NULL" in where
    assert "lower(title) LIKE lower(:q)" in where
    assert "lower(location_text) LIKE lower(:city)" in where
    assert params["q"] == "%research%"
    assert params["kind"] == "internship"
    assert params["country"] == "DE"
    assert params["city"] == "%Berlin%"


def test_public_catalogue_rejects_filters_without_verified_source_fields():
    with pytest.raises(HTTPException) as error:
        _catalogue_public_query(SearchFilters(no_ielts=True))

    assert error.value.status_code == 422
    assert "no_ielts" in error.value.detail["filters"]


def test_fastapi_openapi_schema_is_generated_without_unresolved_models():
    schema = app.openapi()

    assert "/api/v1/opportunities" in schema["paths"]
    assert "/api/v1/admin/pages" in schema["paths"]

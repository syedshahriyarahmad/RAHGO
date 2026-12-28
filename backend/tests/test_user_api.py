from __future__ import annotations

import uuid

from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

from app.auth_api import get_current_user
from app.database import get_db
from app.main import app
from app.models import ApplicationDocument, Base, Country, Language, Opportunity, User


def build_client():
    engine = create_engine(
        "sqlite+pysqlite:///:memory:",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    Base.metadata.create_all(engine)
    session = Session(engine)
    user = User(
        full_name="Workspace User",
        email="workspace@example.test",
        password_hash="argon2-test-hash",
        account_status="active",
    )
    other_user = User(
        full_name="Other User",
        email="other@example.test",
        password_hash="argon2-test-hash",
        account_status="active",
    )
    session.add_all([user, other_user])
    session.flush()
    published = Opportunity(
        title="Verified opportunity",
        slug="verified-opportunity",
        kind="scholarship",
        official_url="https://provider.example.org/opportunity",
        original_source_url="https://provider.example.org/opportunity",
        publication_status="published",
        verification_status="verified",
        application_fee_status="unknown",
        compensation_status="unknown",
    )
    draft = Opportunity(
        title="Private draft",
        slug="private-draft",
        kind="job",
        official_url="https://provider.example.org/draft",
        original_source_url="https://provider.example.org/draft",
        publication_status="pending_review",
        verification_status="unverified",
        application_fee_status="unknown",
        compensation_status="unknown",
    )
    session.add_all([published, draft])
    session.commit()

    def override_db():
        yield session

    def override_user():
        return user

    app.dependency_overrides[get_db] = override_db
    app.dependency_overrides[get_current_user] = override_user
    return TestClient(app), session, user, other_user, published, draft


def teardown_client(client, session):
    client.close()
    session.close()
    app.dependency_overrides.clear()


def test_user_can_save_only_published_opportunities():
    client, session, user, other, published, draft = build_client()
    try:
        ok = client.post(f"/api/v1/users/me/saved/{published.id}")
        assert ok.status_code == 201
        blocked = client.post(f"/api/v1/users/me/saved/{draft.id}")
        assert blocked.status_code == 404
        listing = client.get("/api/v1/users/me/saved")
        assert listing.status_code == 200
        assert listing.json()["total"] == 1
        assert listing.json()["items"][0]["opportunity"]["slug"] == "verified-opportunity"
    finally:
        teardown_client(client, session)


def test_application_tracker_requires_published_record_and_scopes_owner():
    client, session, user, other, published, draft = build_client()
    try:
        blocked = client.post("/api/v1/applications", json={"opportunity_id": str(draft.id)})
        assert blocked.status_code == 404

        created = client.post("/api/v1/applications", json={"opportunity_id": str(published.id), "status": "planning_to_apply"})
        assert created.status_code == 201
        application_id = created.json()["id"]
        assert created.json()["status"] == "planning_to_apply"
        assert created.json()["status_source"] == "student_reported"
        ready = client.patch(f"/api/v1/applications/{application_id}", json={"status": "ready_to_apply"})
        assert ready.status_code == 200
        assert ready.json()["status"] == "ready_to_apply"
        history = client.get(f"/api/v1/applications/{application_id}/history")
        assert history.status_code == 200
        assert [event["to_status"] for event in history.json()["items"]] == ["planning_to_apply", "ready_to_apply"]

        # A different signed-in account cannot read or update this application.
        app.dependency_overrides[get_current_user] = lambda: other
        hidden = client.patch(f"/api/v1/applications/{application_id}", json={"status": "accepted"})
        assert hidden.status_code == 404
        hidden_history = client.get(f"/api/v1/applications/{application_id}/history")
        assert hidden_history.status_code == 404
        listed = client.get("/api/v1/applications")
        assert listed.status_code == 200
        assert listed.json() == []
    finally:
        teardown_client(client, session)


def test_profile_and_dashboard_are_account_scoped():
    client, session, user, other, published, draft = build_client()
    try:
        updated = client.patch("/api/v1/users/me/profile", json={
            "nationality_code": "PK",
            "education_level": "Bachelor",
            "field_of_study": "Computer Science",
            "skills": ["Python", "Security"],
        })
        # Country code validation means the reference row must exist first.
        assert updated.status_code == 422

        from app.models import Country
        session.add(Country(country_code="PK", name="Pakistan", region="Asia"))
        session.commit()
        updated = client.patch("/api/v1/users/me/profile", json={
            "nationality_code": "PK",
            "education_level": "Bachelor",
            "field_of_study": "Computer Science",
            "skills": ["Python", "Security"],
            "discovery_preferences": {"career_goals": "Work in cybersecurity research."},
        })
        assert updated.status_code == 200
        assert updated.json()["user_id"] == str(user.id)
        assert updated.json()["discovery_preferences"]["career_goals"] == "Work in cybersecurity research."

        saved = client.post(f"/api/v1/users/me/saved/{published.id}")
        assert saved.status_code == 201
        overview = client.get("/api/v1/dashboard/overview")
        assert overview.status_code == 200
        assert overview.json()["saved_opportunities"] == 1

        app.dependency_overrides[get_current_user] = lambda: other
        empty_profile = client.get("/api/v1/users/me/profile")
        assert empty_profile.status_code == 200
        assert empty_profile.json()["user_id"] == str(other.id)
        assert empty_profile.json()["country_code"] is None
        assert empty_profile.json()["preferred_language"] == "en"
    finally:
        teardown_client(client, session)


def test_profile_persists_residence_country_and_preferred_language():
    client, session, user, other, published, draft = build_client()
    try:
        session.add(Country(country_code="PK", name="Pakistan", region="Asia"))
        session.add(Language(code="ur", name="Urdu", direction="rtl", is_enabled=True))
        session.commit()
        response = client.patch("/api/v1/users/me/profile", json={
            "country_code": "PK",
            "preferred_language": "ur",
            "nationality_code": "PK",
            "education_level": "Bachelor",
            "field_of_study": "Cybersecurity",
        })
        assert response.status_code == 200, response.json()
        assert response.json()["country_code"] == "PK"
        assert response.json()["preferred_language"] == "ur"
        session.refresh(user)
        assert user.country_code == "PK"
        assert user.preferred_language == "ur"
        fetched = client.get("/api/v1/users/me/profile")
        assert fetched.status_code == 200
        assert fetched.json()["country_code"] == "PK"
        assert fetched.json()["preferred_language"] == "ur"
    finally:
        teardown_client(client, session)


def test_documents_list_is_scoped_to_signed_in_user():
    client, session, user, other, published, draft = build_client()
    try:
        owned = ApplicationDocument(
            user_id=user.id,
            original_filename="cv.pdf",
            object_key=f"users/{user.id}/documents/cv.pdf",
            mime_type="application/pdf",
            file_size_bytes=1024,
            document_type="cv",
            encrypted_at_rest=True,
            upload_status="uploaded",
            scan_status="clean",
        )
        other_document = ApplicationDocument(
            user_id=other.id,
            original_filename="private.pdf",
            object_key=f"users/{other.id}/documents/private.pdf",
            mime_type="application/pdf",
            file_size_bytes=2048,
            document_type="cv",
            encrypted_at_rest=True,
            upload_status="uploaded",
            scan_status="clean",
        )
        session.add_all([owned, other_document])
        session.commit()
        response = client.get("/api/v1/documents")
        assert response.status_code == 200, response.json()
        assert len(response.json()["items"]) == 1
        assert response.json()["items"][0]["filename"] == "cv.pdf"
    finally:
        teardown_client(client, session)


def test_application_reminder_requires_owned_application_and_timezone():
    from datetime import datetime, timezone, timedelta
    from app.models import Application, ApplicationReminder

    client,session,user,other,published,draft=build_client()
    try:
        owned=Application(user_id=user.id,opportunity_id=published.id,status="interested")
        session.add(owned);session.commit()
        missing=client.post(f"/api/v1/applications/{uuid.uuid4()}/reminders",json={
            "remind_at":(datetime.now(timezone.utc)+timedelta(hours=1)).isoformat(),
            "message":"Finish application"
        })
        assert missing.status_code==404

        naive=client.post(f"/api/v1/applications/{owned.id}/reminders",json={
            "remind_at":"2026-12-24T12:00:00",
            "message":"Finish application"
        })
        assert naive.status_code==422

        created=client.post(f"/api/v1/applications/{owned.id}/reminders",json={
            "remind_at":(datetime.now(timezone.utc)+timedelta(hours=2)).isoformat(),
            "message":"Finish application"
        })
        assert created.status_code==201,created.json()
        from uuid import UUID
        record=session.get(ApplicationReminder,UUID(created.json()["id"]))
        assert record.user_id==user.id
        assert record.sent_at is None

        app.dependency_overrides[get_current_user]=lambda:other
        hidden=client.delete(f"/api/v1/applications/{owned.id}/reminders/{record.id}")
        assert hidden.status_code==404
    finally:
        teardown_client(client,session)



def test_student_can_manage_multiple_private_education_records_and_highest_level():
    client, session, user, other, published, draft = build_client()
    try:
        first = client.post("/api/v1/users/me/education", json={
            "education_level": "secondary",
            "degree_title": "Matriculation",
            "field_of_study": "Science",
            "institution_name": "Public School",
            "result_status": "completed",
            "end_year": 2023,
        })
        assert first.status_code == 201, first.json()
        assert first.json()["is_highest"] is True
        assert first.json()["is_public"] is False
        assert first.json()["grade_value"] is None

        second = client.post("/api/v1/users/me/education", json={
            "education_level": "higher_secondary",
            "degree_title": "FSc Pre-Medical",
            "field_of_study": "Pre-Medical",
            "institution_name": "The Lords College of Sciences",
            "result_status": "completed",
            "end_year": 2025,
            "is_highest": True,
        })
        assert second.status_code == 201, second.json()
        assert second.json()["is_highest"] is True

        edit_first = client.patch(f"/api/v1/users/me/education/{first.json()['id']}", json={"notes": "Updated notes", "is_highest": False})
        assert edit_first.status_code == 200
        listing = client.get("/api/v1/users/me/education")
        assert listing.status_code == 200
        assert listing.json()["total"] == 2
        assert listing.json()["highest_education_level"] == "higher_secondary"
        assert sum(1 for item in listing.json()["items"] if item["is_highest"]) == 1
        assert listing.json()["items"][0]["degree_title"] == "FSc Pre-Medical"

        # Clearing the current highest flag promotes another existing record.
        cleared = client.patch(f"/api/v1/users/me/education/{second.json()['id']}", json={"is_highest": False})
        assert cleared.status_code == 200
        listing = client.get("/api/v1/users/me/education")
        assert listing.json()["highest_education_level"] == "secondary"

        duplicate = client.post("/api/v1/users/me/education", json={
            "education_level": "secondary",
            "degree_title": "Matriculation",
            "institution_name": "Public School",
        })
        assert duplicate.status_code == 409

        # Records cannot be read or changed by another signed-in account.
        app.dependency_overrides[get_current_user] = lambda: other
        hidden = client.get("/api/v1/users/me/education")
        assert hidden.json()["total"] == 0
        forbidden = client.patch(f"/api/v1/users/me/education/{first.json()['id']}", json={"notes": "tamper"})
        assert forbidden.status_code == 404
    finally:
        teardown_client(client, session)


def test_student_education_dates_and_optional_grades_are_validated_without_conversion():
    client, session, user, other, published, draft = build_client()
    try:
        invalid = client.post("/api/v1/users/me/education", json={
            "education_level": "bachelors",
            "degree_title": "Bachelor of Science",
            "institution_name": "Example University",
            "start_month": 8,
            "start_year": 2024,
            "end_month": 7,
            "end_year": 2023,
        })
        assert invalid.status_code == 422

        valid = client.post("/api/v1/users/me/education", json={
            "education_level": "bachelors",
            "degree_title": "Bachelor of Science",
            "institution_name": "Example University",
            "start_month": 8,
            "start_year": 2024,
            "currently_studying": True,
        })
        assert valid.status_code == 201, valid.json()
        assert valid.json()["grade_value"] is None
        assert valid.json()["percentage"] is None
        assert valid.json()["result_status"] == "in_progress"
        assert valid.json()["end_year"] is None
    finally:
        teardown_client(client, session)


def test_student_can_attach_only_owned_academic_documents_to_education():
    from app.models import EducationRecord

    client, session, user, other, published, draft = build_client()
    try:
        record = client.post("/api/v1/users/me/education", json={
            "education_level": "secondary",
            "degree_title": "Matric",
            "institution_name": "Example School",
        })
        assert record.status_code == 201
        owned = ApplicationDocument(
            user_id=user.id, original_filename="marksheet.pdf",
            object_key=f"users/{user.id}/documents/marksheet.pdf",
            mime_type="application/pdf", file_size_bytes=1024,
            document_type="academic_transcript", encrypted_at_rest=True,
            upload_status="uploaded", scan_status="clean",
        )
        other_doc = ApplicationDocument(
            user_id=other.id, original_filename="private.pdf",
            object_key=f"users/{other.id}/documents/private.pdf",
            mime_type="application/pdf", file_size_bytes=1024,
            document_type="academic_certificate", encrypted_at_rest=True,
            upload_status="uploaded", scan_status="clean",
        )
        session.add_all([owned, other_doc]); session.commit()
        attached = client.post(f"/api/v1/users/me/education/{record.json()['id']}/documents/{owned.id}")
        assert attached.status_code == 200
        listing = client.get("/api/v1/users/me/education")
        assert listing.json()["items"][0]["documents"][0]["filename"] == "marksheet.pdf"

        forbidden = client.post(f"/api/v1/users/me/education/{record.json()['id']}/documents/{other_doc.id}")
        assert forbidden.status_code == 404
    finally:
        teardown_client(client, session)


def test_education_attachment_rejects_non_academic_document_types():
    client, session, user, other, published, draft = build_client()
    try:
        record = client.post("/api/v1/users/me/education", json={
            "education_level": "secondary",
            "degree_title": "Matric",
            "institution_name": "Example School",
        })
        cv = ApplicationDocument(
            user_id=user.id, original_filename="cv.pdf",
            object_key=f"users/{user.id}/documents/cv-education.pdf",
            mime_type="application/pdf", file_size_bytes=1024,
            document_type="cv", encrypted_at_rest=True,
            upload_status="uploaded", scan_status="clean",
        )
        session.add(cv); session.commit()
        response = client.post(f"/api/v1/users/me/education/{record.json()['id']}/documents/{cv.id}")
        assert response.status_code == 422
    finally:
        teardown_client(client, session)


def test_account_export_is_authenticated_owner_scoped_and_excludes_credentials():
    client, session, user, other, published, draft = build_client()
    try:
        client.post(f"/api/v1/users/me/saved/{published.id}")
        response = client.get("/api/v1/users/me/export")
        assert response.status_code == 200
        data = response.json()
        assert data["account"]["id"] == str(user.id)
        assert data["saved_opportunities"][0]["opportunity"]["slug"] == "verified-opportunity"
        assert "password_hash" not in data["account"]
        assert "documents" in data and "education" in data

        app.dependency_overrides[get_current_user] = lambda: other
        other_export = client.get("/api/v1/users/me/export")
        assert other_export.status_code == 200
        assert other_export.json()["account"]["id"] == str(other.id)
        assert other_export.json()["saved_opportunities"] == []
    finally:
        teardown_client(client, session)


def test_search_alerts_can_be_paused_and_are_owner_scoped():
    client, session, user, other, published, draft = build_client()
    try:
        created = client.post("/api/v1/users/me/alerts", json={
            "query_payload": {"q": "cybersecurity", "kind": "internship"},
            "frequency": "weekly",
        })
        assert created.status_code == 201
        alert_id = created.json()["id"]
        paused = client.patch(f"/api/v1/users/me/alerts/{alert_id}", json={"is_active": False})
        assert paused.status_code == 200
        assert paused.json()["is_active"] is False

        app.dependency_overrides[get_current_user] = lambda: other
        hidden = client.patch(f"/api/v1/users/me/alerts/{alert_id}", json={"is_active": True})
        assert hidden.status_code == 404
    finally:
        teardown_client(client, session)

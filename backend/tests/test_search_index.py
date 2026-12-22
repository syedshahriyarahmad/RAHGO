from datetime import datetime, timezone
from types import SimpleNamespace
from uuid import uuid4

import pytest

from app.integrations.search_index import MeiliSearchAdapter


def test_meili_document_refuses_unpublished_records():
    record = SimpleNamespace(
        publication_status="pending_review",
        archived_at=None,
    )
    with pytest.raises(ValueError, match="Only published"):
        MeiliSearchAdapter.document_for(record)


def test_meili_document_contains_only_public_fields():
    record = SimpleNamespace(
        id=uuid4(), publication_status="published", archived_at=None,
        title="Scholarship", provider_name="Official provider", slug="scholarship", kind="scholarship",
        subcategory="Fully Funded", country_code="DE", city=None,
        description="Official programme", degree_level="Master",
        field_of_study=["Engineering"], required_skills=[], funding_type="Fully Funded",
        employment_type=None, work_arrangement=None, visa_sponsorship=None,
        application_fee_status="unknown", compensation_status="unknown",
        ielts_not_required=None, entrance_exam_required=None, english_taught=None, tuition_status="unknown",
        deadline=None, created_at=datetime.now(timezone.utc), status="open",
        password_hash="must-not-be-indexed",
    )
    document = MeiliSearchAdapter.document_for(record)
    assert document["publication_status"] == "published"
    assert "password_hash" not in document
    assert "application_fee_status" in document


def test_meili_needs_backend_credentials():
    adapter=MeiliSearchAdapter(base_url="",api_key="")
    assert adapter.configured is False
    with pytest.raises(Exception):
        adapter.ensure_index()

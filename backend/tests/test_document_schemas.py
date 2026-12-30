from __future__ import annotations

from uuid import uuid4

import pytest
from pydantic import ValidationError

from app.document_schemas import DocumentUploadRequest


@pytest.mark.parametrize(
    "document_type",
    [
        "passport",
        "national_id",
        "cv",
        "resume",
        "cover_letter",
        "motivation_letter",
        "academic",
        "certificate",
        "academic_certificate",
        "academic_transcript",
        "enrollment_letter",
        "academic_other",
        "language_test",
        "recommendation_letter",
        "experience_certificate",
        "portfolio",
        "supporting_evidence",
        "other",
    ],
)
def test_supported_document_categories(document_type: str):
    request = DocumentUploadRequest(
        filename="evidence.pdf",
        mime_type="application/pdf",
        file_size_bytes=1024,
        document_type=document_type,
    )
    assert request.document_type == document_type


def test_application_document_must_belong_to_one_application():
    request = DocumentUploadRequest(
        filename="cv.pdf",
        mime_type="application/pdf",
        file_size_bytes=1024,
        document_type="cv",
        application_id=uuid4(),
    )
    assert request.application_id is not None


def test_unknown_document_category_is_rejected():
    with pytest.raises(ValidationError):
        DocumentUploadRequest(
            filename="file.pdf",
            mime_type="application/pdf",
            file_size_bytes=1024,
            document_type="unapproved_category",
        )

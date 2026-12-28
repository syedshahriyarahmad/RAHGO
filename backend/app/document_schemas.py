from typing import Literal
from uuid import UUID
from pydantic import BaseModel, Field


DocumentType = Literal["passport","national_id","cv","resume","cover_letter","motivation_letter","academic","certificate","academic_certificate","academic_transcript","enrollment_letter","academic_other","language_test","recommendation_letter","experience_certificate","portfolio","supporting_evidence","other"]


class DocumentUploadRequest(BaseModel):
    filename: str = Field(min_length=1, max_length=255)
    mime_type: str = Field(min_length=3, max_length=120)
    file_size_bytes: int = Field(gt=0, le=20 * 1024 * 1024)
    document_type: DocumentType
    application_id: UUID | None = None
    education_record_id: UUID | None = None


class DocumentCompleteRequest(BaseModel):
    pass

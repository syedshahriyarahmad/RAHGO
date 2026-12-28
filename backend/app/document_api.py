"""Private user document upload, scan-gated download and deletion APIs."""
from __future__ import annotations

import os
import re
from pathlib import Path
from uuid import UUID, uuid4

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from .auth_api import get_current_user
from .database import get_db
from .models import Application, ApplicationDocument, EducationRecord, User
from .storage import (
    StorageNotConfigured, StorageOperationError, delete_object, head_object,
    presign_download, presign_upload, read_object,
)
from .integrations.document_scanner import DocumentScanError, validate_document_bytes
from .integrations.document_readiness import document_pipeline_readiness
from .document_schemas import DocumentUploadRequest

router = APIRouter(prefix="/api/v1/documents", tags=["private-documents"])

MAX_DOCUMENT_SIZE = 20 * 1024 * 1024
ALLOWED_TYPES = {
    ".pdf": "application/pdf",
    ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    ".txt": "text/plain",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
}


def _safe_filename(value: str) -> str:
    name = Path(value.replace("\\", "/")).name
    name = re.sub(r"[^A-Za-z0-9._-]", "_", name)
    name = name.lstrip(".")[:120]
    if not name or name in {".", ".."}:
        raise HTTPException(status_code=422, detail="Filename is invalid.")
    return name


def _serialize(row: ApplicationDocument) -> dict:
    return {
        "id": str(row.id),
        "application_id": str(row.application_id) if row.application_id else None,
        "education_record_id": str(row.education_record_id) if row.education_record_id else None,
        "filename": row.original_filename,
        "mime_type": row.mime_type,
        "size_bytes": row.file_size_bytes,
        "document_type": row.document_type,
        "upload_status": row.upload_status,
        "scan_status": row.scan_status,
        "uploaded_at": row.created_at.isoformat(),
        "scanned_at": row.scanned_at.isoformat() if row.scanned_at else None,
        "download_available": row.upload_status == "uploaded" and row.scan_status == "clean",
    }


@router.post("/upload-url", status_code=201)
def create_document_upload(
    payload: DocumentUploadRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    pipeline = document_pipeline_readiness()
    if not pipeline["document_uploads_enabled"]:
        missing = [
            name for name, ready in (
                ("private storage", pipeline["document_storage_configured"]),
                ("ClamAV malware scanner", pipeline["document_scanning_configured"]),
                ("Redis broker", pipeline["redis_broker_configured"]),
                ("Celery background worker", pipeline["background_worker_connected"]),
                ("Celery Beat scheduler", pipeline["background_scheduler_connected"]),
            ) if not ready
        ]
        if os.getenv("RAHGO_DOCUMENT_UPLOADS_ENABLED", "false").lower() != "true":
            missing.append("RAHGO_DOCUMENT_UPLOADS_ENABLED feature flag")
        raise HTTPException(
            status_code=503,
            detail="Private document uploads are unavailable because these checks are not ready: " + ", ".join(missing) + ".",
        )
    filename = _safe_filename(payload.filename)
    extension = Path(filename).suffix.lower()
    expected_type = ALLOWED_TYPES.get(extension)
    if expected_type is None or payload.mime_type != expected_type:
        raise HTTPException(status_code=415, detail="Allowed file types are PDF, DOCX, TXT, PNG and JPEG. The extension and MIME type must match.")
    if payload.file_size_bytes > MAX_DOCUMENT_SIZE:
        raise HTTPException(status_code=413, detail="Documents must be 20 MB or smaller.")
    if payload.application_id and payload.education_record_id:
        raise HTTPException(status_code=422, detail="A document can be linked to an application or an education record, not both.")
    if payload.education_record_id:
        education = db.scalar(select(EducationRecord).where(EducationRecord.id == payload.education_record_id, EducationRecord.user_id == user.id))
        if education is None:
            raise HTTPException(status_code=404, detail="Education record not found.")
        if payload.document_type not in {"academic", "certificate", "academic_certificate", "academic_transcript", "enrollment_letter", "academic_other"}:
            raise HTTPException(status_code=422, detail="Choose an academic document type for an education attachment.")
    if payload.application_id:
        application = db.scalar(select(Application).where(
            Application.id == payload.application_id,
            Application.user_id == user.id,
        ))
        if application is None:
            raise HTTPException(status_code=404, detail="Application record not found.")
    document_id = uuid4()
    object_key = f"users/{user.id}/documents/{document_id}/{filename}"
    row = ApplicationDocument(
        id=document_id,
        user_id=user.id,
        application_id=payload.application_id,
        education_record_id=payload.education_record_id,
        original_filename=filename,
        object_key=object_key,
        mime_type=payload.mime_type,
        file_size_bytes=payload.file_size_bytes,
        document_type=payload.document_type,
        encrypted_at_rest=False,
        upload_status="pending_upload",
        scan_status="pending_scan",
    )
    try:
        signed = presign_upload(object_key, payload.mime_type, expires_seconds=300)
    except StorageNotConfigured as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except StorageOperationError as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc
    db.add(row)
    db.commit()
    return {
        "document": _serialize(row),
        "upload_url": signed["url"],
        "upload_headers": signed["headers"],
        "expires_in_seconds": signed["expires_in_seconds"],
        "complete_endpoint": f"/api/v1/documents/{row.id}/complete",
    }


@router.post("/{document_id}/complete")
def complete_document_upload(
    document_id: UUID,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    row = db.scalar(select(ApplicationDocument).where(
        ApplicationDocument.id == document_id,
        ApplicationDocument.user_id == user.id,
    ))
    if row is None:
        raise HTTPException(status_code=404, detail="Document not found.")
    if row.upload_status == "uploaded":
        return _serialize(row)
    if row.upload_status != "pending_upload":
        raise HTTPException(status_code=409, detail="This document upload cannot be completed.")
    try:
        head = head_object(row.object_key)
    except StorageNotConfigured as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except StorageOperationError as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc
    if head["content_length"] != row.file_size_bytes or head["content_type"] != row.mime_type:
        try:
            delete_object(row.object_key)
        except Exception:
            pass
        row.upload_status = "rejected"
        row.scan_status = "rejected"
        db.commit()
        raise HTTPException(status_code=422, detail="Uploaded object size or MIME type did not match the upload request.")
    try:
        content = read_object(row.object_key, max_bytes=MAX_DOCUMENT_SIZE)
        validate_document_bytes(row.original_filename, row.mime_type, content)
    except (DocumentScanError, StorageOperationError) as exc:
        try:
            delete_object(row.object_key)
        except Exception:
            pass
        row.upload_status = "rejected"
        row.scan_status = "rejected"
        row.scan_error = str(exc)[:500]
        db.commit()
        raise HTTPException(status_code=422, detail="Uploaded file content does not match its declared document type.") from exc
    except StorageNotConfigured as exc:
        raise HTTPException(status_code=503, detail="Private document storage is not fully configured.") from exc
    row.upload_status = "uploaded"
    row.encrypted_at_rest = True
    row.scan_status = "pending_scan"
    db.commit()
    return _serialize(row)


@router.get("")
def list_my_documents(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    rows = db.scalars(select(ApplicationDocument).where(
        ApplicationDocument.user_id == user.id
    ).order_by(ApplicationDocument.created_at.desc())).all()
    return {"items": [_serialize(row) for row in rows]}


@router.get("/{document_id}/download")
def get_document_download_url(
    document_id: UUID,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    row = db.scalar(select(ApplicationDocument).where(
        ApplicationDocument.id == document_id,
        ApplicationDocument.user_id == user.id,
    ))
    if row is None:
        raise HTTPException(status_code=404, detail="Document not found.")
    if row.upload_status != "uploaded" or row.scan_status != "clean":
        raise HTTPException(status_code=423, detail="This document is not available until malware scanning is complete.")
    try:
        url = presign_download(row.object_key, row.original_filename, row.mime_type, expires_seconds=60)
    except StorageNotConfigured as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except StorageOperationError as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc
    return {"download_url": url, "expires_in_seconds": 60}


@router.delete("/{document_id}")
def delete_my_document(
    document_id: UUID,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    row = db.scalar(select(ApplicationDocument).where(
        ApplicationDocument.id == document_id,
        ApplicationDocument.user_id == user.id,
    ))
    if row is None:
        raise HTTPException(status_code=404, detail="Document not found.")
    try:
        delete_object(row.object_key)
    except StorageNotConfigured as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except StorageOperationError as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc
    db.delete(row)
    db.commit()
    return {"deleted": True}

from __future__ import annotations

from datetime import datetime, timezone
from uuid import uuid4

from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool

from app.auth_api import get_current_user
from app.database import get_db
from app.main import app
from app.models import ApplicationDocument, Base, User


def setup_client():
    engine=create_engine("sqlite+pysqlite:///:memory:",connect_args={"check_same_thread":False},poolclass=StaticPool)
    Base.metadata.create_all(engine)
    db=Session(engine)
    owner=User(full_name="Document Owner",email="owner-doc@example.test",password_hash="hash",account_status="active",email_verified_at=datetime.now(timezone.utc))
    other=User(full_name="Other User",email="other-doc@example.test",password_hash="hash",account_status="active",email_verified_at=datetime.now(timezone.utc))
    db.add_all([owner,other]);db.commit()
    def override_db():
        yield db
    app.dependency_overrides[get_db]=override_db
    app.dependency_overrides[get_current_user]=lambda: owner
    return TestClient(app),db,owner,other


def teardown(client,db):
    client.close();db.close();app.dependency_overrides.clear()


def make_document(db,user,*,scan_status="pending_scan",upload_status="uploaded"):
    record=ApplicationDocument(
        user_id=user.id,original_filename="cv.pdf",
        object_key=f"users/{user.id}/documents/{uuid4()}/cv.pdf",
        mime_type="application/pdf",file_size_bytes=128,
        document_type="cv",encrypted_at_rest=True,
        upload_status=upload_status,scan_status=scan_status,
    )
    db.add(record);db.commit();db.refresh(record)
    return record


def test_upload_url_creates_owner_scoped_pending_document(monkeypatch):
    client,db,owner,other=setup_client()
    try:
        monkeypatch.setenv("RAHGO_DOCUMENT_UPLOADS_ENABLED", "true")
        monkeypatch.setenv("CLAMD_HOST", "clamd")
        monkeypatch.setenv("REDIS_URL", "redis://localhost:6379/0")
        monkeypatch.setattr("app.document_api.document_pipeline_readiness", lambda: {"document_uploads_enabled": True})
        monkeypatch.setattr("app.document_api.presign_upload",lambda *args,**kwargs:{
            "url":"https://storage.example.test/upload","headers":{"Content-Type":"application/pdf"},"expires_in_seconds":300
        })
        response=client.post("/api/v1/documents/upload-url",json={
            "filename":"cv.pdf","mime_type":"application/pdf","file_size_bytes":128,"document_type":"cv"
        })
        assert response.status_code==201,response.json()
        body=response.json()
        assert body["document"]["upload_status"]=="pending_upload"
        assert body["document"]["scan_status"]=="pending_scan"
        assert body["expires_in_seconds"]==300
        from uuid import UUID
        row=db.get(ApplicationDocument,UUID(body["document"]["id"]))
        assert row.user_id==owner.id
    finally:
        teardown(client,db)


def test_upload_rejects_mime_extension_mismatch(monkeypatch):
    client,db,owner,other=setup_client()
    try:
        monkeypatch.setenv("RAHGO_DOCUMENT_UPLOADS_ENABLED", "true")
        monkeypatch.setenv("CLAMD_HOST", "clamd")
        monkeypatch.setenv("REDIS_URL", "redis://localhost:6379/0")
        monkeypatch.setattr("app.document_api.document_pipeline_readiness", lambda: {"document_uploads_enabled": True})
        response=client.post("/api/v1/documents/upload-url",json={
            "filename":"fake.pdf","mime_type":"image/png","file_size_bytes":128,"document_type":"cv"
        })
        assert response.status_code==415
    finally:
        teardown(client,db)


def test_document_download_is_blocked_until_clean_scan(monkeypatch):
    client,db,owner,other=setup_client()
    try:
        record=make_document(db,owner,scan_status="pending_scan")
        called=[]
        monkeypatch.setattr("app.document_api.presign_download",lambda *args,**kwargs:called.append(args) or "https://storage.test/file")
        response=client.get(f"/api/v1/documents/{record.id}/download")
        assert response.status_code==423
        assert called==[]
    finally:
        teardown(client,db)


def test_user_cannot_download_another_accounts_document(monkeypatch):
    client,db,owner,other=setup_client()
    try:
        record=make_document(db,other,scan_status="clean")
        called=[]
        monkeypatch.setattr("app.document_api.presign_download",lambda *args,**kwargs:called.append(args) or "https://storage.test/file")
        response=client.get(f"/api/v1/documents/{record.id}/download")
        assert response.status_code==404
        assert called==[]
    finally:
        teardown(client,db)


def test_complete_upload_accepts_supabase_managed_encryption_without_sse_header(monkeypatch):
    client,db,owner,other=setup_client()
    try:
        record=make_document(db,owner,scan_status="pending_scan",upload_status="pending_upload")
        record.file_size_bytes=128
        db.commit()
        monkeypatch.setattr("app.document_api.head_object",lambda key:{
            "content_length":128,"content_type":"application/pdf","server_side_encryption":None,
        })
        monkeypatch.setattr("app.document_api.read_object",lambda key,max_bytes:b"%PDF-1.7\\n"+b"x"*120)
        response=client.post(f"/api/v1/documents/{record.id}/complete")
        assert response.status_code==200,response.json()
        db.refresh(record)
        assert record.upload_status=="uploaded"
        assert record.scan_status=="pending_scan"
        assert record.encrypted_at_rest is True
    finally:
        teardown(client,db)


def test_complete_upload_accepts_matching_encrypted_object(monkeypatch):
    client,db,owner,other=setup_client()
    try:
        record=make_document(db,owner,scan_status="pending_scan",upload_status="pending_upload")
        monkeypatch.setattr("app.document_api.head_object",lambda key:{
            "content_length":128,"content_type":"application/pdf","server_side_encryption":None,
        })
        monkeypatch.setattr("app.document_api.read_object",lambda key,max_bytes:b"%PDF-1.7\\n"+b"x"*120)
        response=client.post(f"/api/v1/documents/{record.id}/complete")
        assert response.status_code==200,response.json()
        db.refresh(record)
        assert record.upload_status=="uploaded"
        assert record.scan_status=="pending_scan"
        assert record.encrypted_at_rest is True
    finally:
        teardown(client,db)


def test_complete_upload_rejects_fake_pdf_signature(monkeypatch):
    client,db,owner,other=setup_client()
    try:
        record=make_document(db,owner,scan_status="pending_scan",upload_status="pending_upload")
        monkeypatch.setattr("app.document_api.head_object",lambda key:{
            "content_length":128,"content_type":"application/pdf","server_side_encryption":"AES256",
        })
        monkeypatch.setattr("app.document_api.read_object",lambda key,max_bytes:b"not a PDF"+b"x"*119)
        deleted=[]
        monkeypatch.setattr("app.document_api.delete_object",lambda key:deleted.append(key))
        response=client.post(f"/api/v1/documents/{record.id}/complete")
        assert response.status_code==422
        assert deleted==[record.object_key]
        db.refresh(record)
        assert record.upload_status=="rejected"
        assert record.scan_status=="rejected"
    finally:
        teardown(client,db)


def test_upload_url_fails_closed_when_scanner_worker_is_not_enabled(monkeypatch):
    client,db,owner,other=setup_client()
    try:
        monkeypatch.delenv("RAHGO_DOCUMENT_UPLOADS_ENABLED", raising=False)
        monkeypatch.delenv("CLAMD_HOST", raising=False)
        monkeypatch.delenv("REDIS_URL", raising=False)
        called=[]
        monkeypatch.setattr("app.document_api.presign_upload",lambda *args,**kwargs:called.append(args))
        response=client.post("/api/v1/documents/upload-url",json={
            "filename":"cv.pdf","mime_type":"application/pdf","file_size_bytes":128,"document_type":"cv"
        })
        assert response.status_code==503
        assert called==[]
        assert db.query(ApplicationDocument).count()==0
    finally:
        teardown(client,db)

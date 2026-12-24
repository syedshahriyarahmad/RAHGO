from __future__ import annotations

from app import storage


class FakeS3Client:
    def __init__(self):
        self.params = None

    def generate_presigned_url(self, operation, *, Params, ExpiresIn, HttpMethod):
        self.params = Params
        return "https://storage.example.test/presigned-upload"


def test_supabase_presigned_upload_does_not_send_unsupported_sse_headers(monkeypatch):
    client = FakeS3Client()
    monkeypatch.setattr(storage, "get_s3_client", lambda: client)
    monkeypatch.setattr(storage, "get_bucket", lambda: "rahgo-private-documents")

    result = storage.presign_upload(
        "users/user-id/documents/document-id/cv.pdf",
        "application/pdf",
        expires_seconds=300,
    )

    assert result["url"] == "https://storage.example.test/presigned-upload"
    assert result["headers"] == {"Content-Type": "application/pdf"}
    assert client.params == {
        "Bucket": "rahgo-private-documents",
        "Key": "users/user-id/documents/document-id/cv.pdf",
        "ContentType": "application/pdf",
    }
    assert "ServerSideEncryption" not in client.params

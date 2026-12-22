"""File signature validation and ClamAV scanner for private documents."""
from __future__ import annotations

import io
import os
import zipfile
from pathlib import Path


class ScannerNotConfigured(RuntimeError):
    pass


class DocumentScanError(RuntimeError):
    pass


class InfectedDocument(DocumentScanError):
    pass


def validate_document_bytes(filename: str, declared_mime: str, content: bytes) -> str:
    suffix = Path(filename).suffix.lower()
    signatures = {
        ".pdf": "application/pdf",
        ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        ".txt": "text/plain",
        ".png": "image/png",
        ".jpg": "image/jpeg",
        ".jpeg": "image/jpeg",
    }
    expected = signatures.get(suffix)
    if expected is None or expected != declared_mime:
        raise DocumentScanError("The document extension and declared MIME type are not allowed.")
    if suffix == ".pdf" and not content.startswith(b"%PDF-"):
        raise DocumentScanError("The uploaded file is not a valid PDF signature.")
    if suffix == ".png" and not content.startswith(b"\x89PNG\r\n\x1a\n"):
        raise DocumentScanError("The uploaded file is not a valid PNG signature.")
    if suffix in {".jpg", ".jpeg"} and not content.startswith(b"\xff\xd8\xff"):
        raise DocumentScanError("The uploaded file is not a valid JPEG signature.")
    if suffix == ".docx":
        try:
            with zipfile.ZipFile(io.BytesIO(content)) as archive:
                names = set(archive.namelist())
                if "[Content_Types].xml" not in names or "word/document.xml" not in names:
                    raise DocumentScanError("The DOCX file is missing the required document structure.")
                if len(names) > 10000:
                    raise DocumentScanError("The DOCX archive contains too many entries.")
        except zipfile.BadZipFile as exc:
            raise DocumentScanError("The uploaded DOCX file is not a valid Office archive.") from exc
    if suffix == ".txt":
        if b"\x00" in content:
            raise DocumentScanError("Text documents cannot contain binary null bytes.")
        try:
            content.decode("utf-8")
        except UnicodeDecodeError as exc:
            raise DocumentScanError("Text documents must be valid UTF-8.") from exc
    return expected


def scan_with_clamav(content: bytes) -> str:
    host = os.getenv("CLAMD_HOST", "").strip()
    if not host:
        raise ScannerNotConfigured("CLAMD_HOST is not configured; document remains unavailable until malware scanning is enabled.")
    try:
        import clamd
        scanner = clamd.ClamdNetworkSocket(
            host=host,
            port=int(os.getenv("CLAMD_PORT", "3310")),
            timeout=int(os.getenv("CLAMD_TIMEOUT_SECONDS", "45")),
        )
        scanner.ping()
        result = scanner.instream(io.BytesIO(content))
    except Exception as exc:
        raise ScannerNotConfigured("ClamAV scanning service is unavailable.") from exc

    status, detail = result.get("stream", ("ERROR", "No scan result"))
    if status == "OK":
        return "clean"
    if status == "FOUND":
        raise InfectedDocument("Malware was detected in the uploaded document.")
    raise DocumentScanError("ClamAV could not complete the document scan: " + str(detail)[:300])

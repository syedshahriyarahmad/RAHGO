from io import BytesIO
from zipfile import ZipFile

import pytest

from app.integrations.document_scanner import (
    DocumentScanError, InfectedDocument, ScannerNotConfigured,
    scan_with_clamav, validate_document_bytes,
)


def docx_bytes():
    output=BytesIO()
    with ZipFile(output,"w") as archive:
        archive.writestr("[Content_Types].xml","<Types/>")
        archive.writestr("word/document.xml","<document/>")
    return output.getvalue()


@pytest.mark.parametrize("filename,mime,content", [
    ("resume.pdf","application/pdf",b"%PDF-1.7\n"),
    ("image.png","image/png",b"\x89PNG\r\n\x1a\ncontent"),
    ("photo.jpg","image/jpeg",b"\xff\xd8\xffcontent"),
    ("notes.txt","text/plain",b"UTF-8 notes"),
])
def test_known_document_signatures_are_accepted(filename,mime,content):
    assert validate_document_bytes(filename,mime,content)==mime


def test_docx_requires_valid_office_zip_structure():
    assert validate_document_bytes("cv.docx","application/vnd.openxmlformats-officedocument.wordprocessingml.document",docx_bytes()).endswith("document")


def test_mime_extension_mismatch_is_rejected():
    with pytest.raises(DocumentScanError):
        validate_document_bytes("report.pdf","image/png",b"\x89PNG\r\n\x1a\n")


def test_fake_pdf_signature_is_rejected():
    with pytest.raises(DocumentScanError):
        validate_document_bytes("report.pdf","application/pdf",b"plain text")


def test_docx_without_word_document_is_rejected():
    output=BytesIO()
    with ZipFile(output,"w") as archive:
        archive.writestr("[Content_Types].xml","<Types/>")
    with pytest.raises(DocumentScanError):
        validate_document_bytes("fake.docx","application/vnd.openxmlformats-officedocument.wordprocessingml.document",output.getvalue())


def test_clamav_is_fail_closed_when_not_configured(monkeypatch):
    monkeypatch.delenv("CLAMD_HOST",raising=False)
    with pytest.raises(ScannerNotConfigured):
        scan_with_clamav(b"%PDF-1.7")


def test_infected_exception_is_a_distinct_scan_state():
    assert issubclass(InfectedDocument,DocumentScanError)

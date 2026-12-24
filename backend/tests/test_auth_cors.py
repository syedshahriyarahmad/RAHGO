from __future__ import annotations

import pytest
from fastapi import HTTPException
from starlette.requests import Request

from app.auth_api import _check_browser_origin
from app.admin_auth_api import _check_origin


def request_with_origin(origin: str) -> Request:
    return Request({
        "type": "http",
        "http_version": "1.1",
        "method": "POST",
        "scheme": "https",
        "path": "/api/v1/auth/login",
        "raw_path": b"/api/v1/auth/login",
        "query_string": b"",
        "headers": [(b"origin", origin.encode("latin-1"))],
        "client": ("203.0.113.10", 12345),
        "server": ("rahgo-api.test", 443),
    })


@pytest.mark.parametrize("origin", [
    "https://rahgo.vercel.app",
    "https://rahgo-syedshahriyarahmad.vercel.app",
])
def test_user_auth_accepts_current_public_website_origins(monkeypatch, origin):
    monkeypatch.delenv("RAHGO_CORS_ORIGINS", raising=False)
    _check_browser_origin(request_with_origin(origin))


@pytest.mark.parametrize("origin", [
    "https://rahgo.vercel.app",
    "https://rahgo-syedshahriyarahmad.vercel.app",
])
def test_admin_auth_accepts_current_public_website_origins(monkeypatch, origin):
    monkeypatch.delenv("RAHGO_CORS_ORIGINS", raising=False)
    _check_origin(request_with_origin(origin))


def test_user_auth_rejects_unlisted_origins(monkeypatch):
    monkeypatch.delenv("RAHGO_CORS_ORIGINS", raising=False)
    with pytest.raises(HTTPException) as error:
        _check_browser_origin(request_with_origin("https://attacker.example"))
    assert error.value.status_code == 403


def test_admin_auth_rejects_unlisted_origins(monkeypatch):
    monkeypatch.delenv("RAHGO_CORS_ORIGINS", raising=False)
    with pytest.raises(HTTPException) as error:
        _check_origin(request_with_origin("https://attacker.example"))
    assert error.value.status_code == 403

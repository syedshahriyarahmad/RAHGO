from __future__ import annotations

import pytest
from starlette.requests import Request

from app.auth_api import _client_ip as user_client_ip
from app.admin_auth_api import _client_ip as admin_client_ip


def request_with_headers(headers: dict[str, str]) -> Request:
    return Request({
        "type": "http",
        "http_version": "1.1",
        "method": "POST",
        "scheme": "https",
        "path": "/api/v1/auth/login",
        "raw_path": b"/api/v1/auth/login",
        "query_string": b"",
        "headers": [(key.lower().encode(), value.encode()) for key, value in headers.items()],
        "client": ("10.0.0.8", 12345),
        "server": ("rahgo-api.test", 443),
    })


@pytest.mark.parametrize("resolver", [user_client_ip, admin_client_ip])
def test_vercel_runtime_uses_valid_edge_forwarded_client_ip(monkeypatch, resolver):
    monkeypatch.setenv("VERCEL", "1")
    request = request_with_headers({"x-real-ip": "203.0.113.19", "x-forwarded-for": "198.51.100.44, 203.0.113.19"})

    assert resolver(request) == "203.0.113.19"


@pytest.mark.parametrize("resolver", [user_client_ip, admin_client_ip])
def test_non_vercel_runtime_does_not_trust_forwarded_ip(monkeypatch, resolver):
    monkeypatch.delenv("VERCEL", raising=False)
    request = request_with_headers({"x-forwarded-for": "203.0.113.19"})

    assert resolver(request) == "10.0.0.8"


@pytest.mark.parametrize("resolver", [user_client_ip, admin_client_ip])
def test_vercel_runtime_falls_back_when_forwarded_ip_is_invalid(monkeypatch, resolver):
    monkeypatch.setenv("VERCEL", "1")
    request = request_with_headers({"x-real-ip": "not-an-ip", "x-forwarded-for": "203.0.113.19"})

    assert resolver(request) == "10.0.0.8"

"""Cookie settings for the cross-origin RAHGO web/API deployment."""
from __future__ import annotations

import os


def cookie_security_settings() -> tuple[bool, str]:
    """Return secure/SameSite flags compatible with the configured web/API origins.

    The web and API are separate Vercel hostnames, so browser session cookies
    need SameSite=None over HTTPS. Local development may explicitly select
    SameSite=Lax and RAHGO_COOKIE_SECURE=false.
    """
    secure = os.getenv("RAHGO_COOKIE_SECURE", "true").strip().lower() != "false"
    same_site = os.getenv("RAHGO_COOKIE_SAMESITE", "none").strip().lower()
    if same_site not in {"lax", "strict", "none"}:
        same_site = "none"
    if same_site == "none":
        secure = True
    return secure, same_site

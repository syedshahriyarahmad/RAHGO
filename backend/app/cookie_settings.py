"""Cookie settings for RAHGO browser and native clients."""
from __future__ import annotations

import os


def cookie_security_settings() -> tuple[bool, str]:
    """Return secure cookie flags for the same-origin browser API proxy.

    SameSite=Lax is the safe default because browser API requests are routed
    through the website origin. Cross-site deployments may explicitly select
    SameSite=None, which always requires Secure cookies.
    """
    secure = os.getenv("RAHGO_COOKIE_SECURE", "true").strip().lower() != "false"
    same_site = os.getenv("RAHGO_COOKIE_SAMESITE", "lax").strip().lower()
    if same_site not in {"lax", "strict", "none"}:
        same_site = "none"
    if same_site == "none":
        secure = True
    return secure, same_site

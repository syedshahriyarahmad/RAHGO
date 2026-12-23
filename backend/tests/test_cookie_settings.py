from app.cookie_settings import cookie_security_settings


def test_cross_origin_cookie_defaults_are_secure_and_none(monkeypatch):
    monkeypatch.delenv("RAHGO_COOKIE_SECURE", raising=False)
    monkeypatch.delenv("RAHGO_COOKIE_SAMESITE", raising=False)
    assert cookie_security_settings() == (True, "none")


def test_local_development_can_explicitly_use_lax_cookie(monkeypatch):
    monkeypatch.setenv("RAHGO_COOKIE_SECURE", "false")
    monkeypatch.setenv("RAHGO_COOKIE_SAMESITE", "lax")
    assert cookie_security_settings() == (False, "lax")


def test_none_cookie_is_always_secure(monkeypatch):
    monkeypatch.setenv("RAHGO_COOKIE_SECURE", "false")
    monkeypatch.setenv("RAHGO_COOKIE_SAMESITE", "none")
    assert cookie_security_settings() == (True, "none")


def test_invalid_cookie_policy_falls_back_to_secure_none(monkeypatch):
    monkeypatch.setenv("RAHGO_COOKIE_SECURE", "true")
    monkeypatch.setenv("RAHGO_COOKIE_SAMESITE", "invalid")
    assert cookie_security_settings() == (True, "none")

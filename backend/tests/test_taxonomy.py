from app.models import Opportunity, Source
from app.schemas import SearchFilters


def test_opportunity_defaults_are_private_review():
    column = Opportunity.__table__.c.publication_status
    assert column.default.arg == "pending_review"
    assert Opportunity.__table__.c.verification_status.default.arg == "unverified"


def test_source_defaults_require_admin_review():
    assert Source.__table__.c.approval_status.default.arg == "pending_review"
    assert Source.__table__.c.permission_status.default.arg == "not_reviewed"


def test_search_filters_reject_unbounded_closing_window():
    SearchFilters(closing_soon_days=30)
    try:
        SearchFilters(closing_soon_days=500)
    except Exception:
        return
    raise AssertionError("closing_soon_days must be limited to 90 days")

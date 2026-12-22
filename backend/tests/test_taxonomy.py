from sqlalchemy import create_engine, inspect

from app.models import Base, Opportunity, Source, University
from app.schemas import SearchFilters


def test_metadata_creates_full_schema_on_sqlite():
    engine = create_engine("sqlite+pysqlite:///:memory:")
    Base.metadata.create_all(engine)
    tables = set(inspect(engine).get_table_names())
    required = {
        "countries", "universities", "university_campuses", "faculties",
        "departments", "study_programmes", "opportunities",
        "opportunity_universities", "sources", "opportunity_sources",
        "eligibility_rules", "verification_records", "opportunity_updates",
        "agent_tasks", "agent_runs", "publishing_reviews", "users",
        "user_profiles", "user_sessions", "saved_opportunities",
        "applications", "application_documents", "application_reminders",
        "admin_users", "admin_roles", "admin_permissions", "organization_users",
        "subscription_plans", "subscriptions", "payments", "invoices",
        "refunds", "payment_webhooks", "notifications", "translations",
        "audit_logs",
    }
    assert required.issubset(tables)


def test_opportunities_default_to_private_review_and_unknown_financial_status():
    columns = Opportunity.__table__.c
    assert columns.publication_status.default.arg == "pending_review"
    assert columns.verification_status.default.arg == "unverified"
    assert columns.compensation_status.default.arg == "unknown"
    assert columns.application_fee_status.default.arg == "unknown"


def test_sources_default_to_pending_permission_review():
    columns = Source.__table__.c
    assert columns.approval_status.default.arg == "pending_review"
    assert columns.permission_status.default.arg == "not_reviewed"


def test_universities_are_not_public_by_default():
    columns = University.__table__.c
    assert columns.publication_status.default.arg == "draft"
    assert columns.verified_status.default.arg == "unverified"


def test_search_filters_reject_unbounded_closing_window():
    SearchFilters(closing_soon_days=30)
    try:
        SearchFilters(closing_soon_days=500)
    except Exception:
        return
    raise AssertionError("closing_soon_days must be limited to 90 days")

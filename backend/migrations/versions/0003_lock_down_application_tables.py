"""Lock down the private RAHGO application tables in Supabase.

Revision ID: 0003_lock_down_application_tables
Revises: 0002_additive_schema

The public catalog tables are deliberately not included: this migration only
operates on SQLAlchemy Base.metadata tables used by the FastAPI application.
"""
from __future__ import annotations

from alembic import op

from app.models import Base

revision = "0003_lock_down_application_tables"
down_revision = "0002_additive_schema"
branch_labels = None
depends_on = None


def upgrade() -> None:
    bind = op.get_bind()
    preparer = bind.dialect.identifier_preparer

    # Supabase's current default privileges grant broad access to anon and
    # authenticated for newly created public-schema objects. Remove those
    # defaults for future backend-created objects before granting no public
    # access to the application tables below.
    op.execute(
        "ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public "
        "REVOKE ALL ON TABLES FROM PUBLIC, anon, authenticated"
    )
    op.execute(
        "ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public "
        "REVOKE ALL ON SEQUENCES FROM PUBLIC, anon, authenticated"
    )
    op.execute(
        "ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public "
        "REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC, anon, authenticated"
    )

    for table_name in sorted(Base.metadata.tables):
        quoted_table = preparer.quote(table_name)
        qualified_table = f"public.{quoted_table}"
        op.execute(f"ALTER TABLE {qualified_table} ENABLE ROW LEVEL SECURITY")
        op.execute(
            f"REVOKE ALL PRIVILEGES ON TABLE {qualified_table} "
            "FROM PUBLIC, anon, authenticated"
        )


def downgrade() -> None:
    raise RuntimeError(
        "Application-table security is forward-only. "
        "Do not restore broad Supabase API privileges automatically."
    )

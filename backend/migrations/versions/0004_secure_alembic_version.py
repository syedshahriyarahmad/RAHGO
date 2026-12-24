"""Secure Alembic metadata and restore the public source-policy dependency.

Revision ID: 0004_secure_alembic_version
Revises: 0003_lockdown_app_tables

The Alembic version table is operational metadata, not public API data.
The catalog source SELECT grant is safe only because catalog_sources has a
row-level policy that exposes approved sources with allowed permissions.
"""
from __future__ import annotations

from alembic import op

revision = "0004_secure_alembic_version"
down_revision = "0003_lockdown_app_tables"
branch_labels = None
depends_on = None


def upgrade() -> None:
    # Supabase's default grants can expose the version table even though the
    # application tables are locked down. The migration owner retains access.
    op.execute("ALTER TABLE public.alembic_version ENABLE ROW LEVEL SECURITY")
    op.execute(
        "REVOKE ALL PRIVILEGES ON TABLE public.alembic_version "
        "FROM PUBLIC, anon, authenticated"
    )

    # The catalog_opportunities SELECT policy uses an EXISTS subquery against
    # catalog_sources. PostgreSQL checks the caller's table privileges for
    # that subquery, so the public roles need SELECT on the source table.
    # Its RLS policy still restricts visible rows to approved + allowed sources.
    op.execute(
        "GRANT SELECT ON TABLE public.catalog_sources TO anon, authenticated"
    )


def downgrade() -> None:
    raise RuntimeError(
        "Database access hardening is forward-only. "
        "Do not restore API-role access to the migration version table."
    )

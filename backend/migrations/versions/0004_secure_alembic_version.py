"""Secure Alembic's own version table from Supabase API roles.

Revision ID: 0004_secure_alembic_version
Revises: 0003_lockdown_app_tables

The Alembic version table is operational metadata, not public API data.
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


def downgrade() -> None:
    raise RuntimeError(
        "Alembic metadata hardening is forward-only. "
        "Do not restore API-role access to the migration version table."
    )

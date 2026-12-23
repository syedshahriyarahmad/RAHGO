"""Create newly added RAHGO tables without altering existing data.

Revision ID: 0002_additive_schema
Revises: 0001_initial_schema

This additive migration calls SQLAlchemy metadata.create_all(checkfirst=True),
so installations that already applied the original bootstrap migration gain
new tables such as newsletter campaigns and source discovery candidates.
Existing tables are left untouched by create_all.
"""
from alembic import op

from app.models import Base

revision = "0002_additive_schema"
down_revision = "0001_initial_schema"
branch_labels = None
depends_on = None


def upgrade() -> None:
    Base.metadata.create_all(bind=op.get_bind(), checkfirst=True)


def downgrade() -> None:
    # Intentionally non-destructive. Application data and prior schema are kept.
    # Roll back new feature tables only through an explicit, reviewed migration.
    pass

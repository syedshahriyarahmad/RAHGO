"""Add optional international mobile number to student profiles.

Revision ID: 0008_user_profile_phone
Revises: 0007_education_subjects
"""
from alembic import op
import sqlalchemy as sa

revision = "0008_user_profile_phone"
down_revision = "0007_education_subjects"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("user_profiles", sa.Column("phone_number", sa.String(length=16), nullable=True))


def downgrade() -> None:
    raise RuntimeError("Student contact data is forward-only to protect profile records.")

"""Add structured academic subjects to student education history.

Revision ID: 0007_education_subjects
Revises: 0006_student_education_history
"""
from alembic import op
import sqlalchemy as sa

revision = "0007_education_subjects"
down_revision = "0006_student_education_history"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column(
        "education_records",
        sa.Column("subjects", sa.JSON(), nullable=False, server_default=sa.text("'[]'::json")),
    )


def downgrade() -> None:
    raise RuntimeError("Education subject data is forward-only to protect student records.")

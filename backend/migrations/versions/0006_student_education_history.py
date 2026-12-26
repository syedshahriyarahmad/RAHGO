"""Add private multi-record student education history.

Revision ID: 0006_student_education_history
Revises: 0005_unify_catalogue_tables
"""
from alembic import op
import sqlalchemy as sa

revision = "0006_student_education_history"
down_revision = "0005_unify_catalogue_tables"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "education_records",
        sa.Column("id", sa.Uuid(), primary_key=True, nullable=False),
        sa.Column("user_id", sa.Uuid(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("education_level", sa.String(50), nullable=False),
        sa.Column("degree_title", sa.String(180), nullable=False),
        sa.Column("field_of_study", sa.String(180)),
        sa.Column("specialization", sa.String(180)),
        sa.Column("institution_name", sa.String(240), nullable=False),
        sa.Column("country_code", sa.String(2), sa.ForeignKey("countries.country_code")),
        sa.Column("city", sa.String(140)),
        sa.Column("institution_type", sa.String(60)),
        sa.Column("study_mode", sa.String(30), nullable=False, server_default="full_time"),
        sa.Column("start_month", sa.Integer()),
        sa.Column("start_year", sa.Integer()),
        sa.Column("end_month", sa.Integer()),
        sa.Column("end_year", sa.Integer()),
        sa.Column("currently_studying", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("result_status", sa.String(30), nullable=False, server_default="in_progress"),
        sa.Column("grade_value", sa.String(80)),
        sa.Column("grading_scale", sa.String(80)),
        sa.Column("percentage", sa.Numeric(6, 2)),
        sa.Column("class_division", sa.String(80)),
        sa.Column("verification_status", sa.String(30), nullable=False, server_default="unverified"),
        sa.Column("notes", sa.Text()),
        sa.Column("is_public", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("is_highest", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
    )
    # Preserve existing single-qualification profile data as the first history record.
    op.execute("""
        INSERT INTO public.education_records (
            id, user_id, education_level, degree_title, institution_name,
            field_of_study, end_year, result_status, is_highest, is_public,
            study_mode, currently_studying, verification_status, created_at, updated_at
        )
        SELECT
            gen_random_uuid(), p.user_id,
            CASE
                WHEN lower(p.education_level) LIKE '%postdoctoral%' THEN 'postdoctoral'
                WHEN lower(p.education_level) LIKE '%phd%' OR lower(p.education_level) LIKE '%doctoral%' OR lower(p.education_level) LIKE '%dphil%' THEN 'doctoral'
                WHEN lower(p.education_level) LIKE '%mphil%' THEN 'mphil'
                WHEN lower(p.education_level) LIKE '%master%' OR lower(p.education_level) LIKE '%msc%' OR lower(p.education_level) LIKE '%mba%' THEN 'masters'
                WHEN lower(p.education_level) LIKE '%bachelor%' OR lower(p.education_level) LIKE '%bsc%' OR lower(p.education_level) LIKE '%bba%' OR lower(p.education_level) LIKE '%bs %' THEN 'bachelors'
                WHEN lower(p.education_level) LIKE '%associate%' THEN 'associate_degree'
                WHEN lower(p.education_level) LIKE '%certificate%' THEN 'certificate'
                WHEN lower(p.education_level) LIKE '%diploma%' THEN 'diploma'
                WHEN lower(p.education_level) LIKE '%higher secondary%' OR lower(p.education_level) LIKE '%intermediate%' OR lower(p.education_level) LIKE '%fsc%' OR lower(p.education_level) LIKE '%hssc%' OR lower(p.education_level) LIKE '%a-level%' THEN 'higher_secondary'
                WHEN lower(p.education_level) LIKE '%matric%' OR lower(p.education_level) LIKE '%secondary%' OR lower(p.education_level) LIKE '%o-level%' OR lower(p.education_level) LIKE '%ssc%' THEN 'secondary'
                WHEN lower(p.education_level) LIKE '%middle%' THEN 'middle'
                WHEN lower(p.education_level) LIKE '%primary%' THEN 'primary'
                ELSE 'other'
            END,
            COALESCE(NULLIF(btrim(p.education_level), ''), 'Existing qualification'),
            COALESCE(NULLIF(btrim(p.institution_name), ''), 'Institution not provided'),
            p.field_of_study, p.graduation_year,
            CASE WHEN p.graduation_year IS NULL THEN 'in_progress' ELSE 'completed' END,
            true, false, 'full_time', false, 'unverified', now(), now()
        FROM public.user_profiles AS p
        WHERE NULLIF(btrim(p.education_level), '') IS NOT NULL
           OR NULLIF(btrim(p.institution_name), '') IS NOT NULL
    """)
    op.create_index("ix_education_records_user_id", "education_records", ["user_id"])
    op.create_index("ix_education_user_chronology", "education_records", ["user_id", "start_year", "start_month"])
    op.create_index("ix_education_user_highest", "education_records", ["user_id", "is_highest"])
    op.add_column("application_documents", sa.Column("education_record_id", sa.Uuid(), nullable=True))
    op.create_foreign_key("fk_application_documents_education_record_id", "application_documents", "education_records", ["education_record_id"], ["id"], ondelete="SET NULL")
    op.create_index("ix_application_documents_education_record_id", "application_documents", ["education_record_id"])
    op.execute("ALTER TABLE public.education_records ENABLE ROW LEVEL SECURITY")
    op.execute("REVOKE ALL PRIVILEGES ON TABLE public.education_records FROM PUBLIC, anon, authenticated")


def downgrade() -> None:
    raise RuntimeError("Student education history is forward-only to protect private academic records.")

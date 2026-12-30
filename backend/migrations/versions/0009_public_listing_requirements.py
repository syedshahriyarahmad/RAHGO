"""Expose opportunity requirements and verification freshness in public feed.

Revision ID: 0009_public_listing_requirements
Revises: 0008_user_profile_phone
"""
from alembic import op

revision = "0009_public_listing_requirements"
down_revision = "0008_user_profile_phone"
branch_labels = None
depends_on = None


def upgrade() -> None:
    # Append columns to preserve the existing view's column order and consumers.
    op.execute(
        """
        CREATE OR REPLACE VIEW public.catalog_public_discovery AS
        SELECT
            o.id,
            o.slug::text AS slug,
            o.title::text AS title,
            o.kind::text AS kind,
            o.provider_name::text AS provider_name,
            o.country_code::char(2) AS country_code,
            o.location_text,
            o.description,
            o.eligibility_summary,
            o.benefits::jsonb AS benefits,
            o.deadline,
            o.deadline_timezone::text AS deadline_timezone,
            o.official_url,
            o.original_source_url AS source_url,
            o.discovered_at,
            o.last_checked_at,
            o.verification_status::text AS verification_status,
            o.publication_status::text AS publication_status,
            o.required_documents::jsonb AS required_documents,
            o.application_url,
            o.last_verified_at
        FROM public.opportunities AS o
        WHERE o.publication_status = 'published'
          AND o.verification_status = 'verified'
          AND o.archived_at IS NULL
          AND EXISTS (
              SELECT 1 FROM public.sources AS s
              WHERE s.id = o.source_id
                AND s.approval_status = 'approved'
                AND s.permission_status = 'approved'
          )
        """
    )
    op.execute("ALTER VIEW public.catalog_public_discovery SET (security_invoker = true)")
    op.execute("GRANT SELECT ON TABLE public.catalog_public_discovery TO anon, authenticated")


def downgrade() -> None:
    raise RuntimeError(
        "Public catalogue view expansion is forward-only; do not remove fields "
        "while clients may depend on them."
    )

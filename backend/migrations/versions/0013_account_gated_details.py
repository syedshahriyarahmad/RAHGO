"""Limit public catalogue access to preview fields; require account for details.

Revision ID: 0013_gated_details
Revises: 0012_admin_counts
"""
from alembic import op

revision = "0013_gated_details"
down_revision = "0012_admin_counts"
branch_labels = None
depends_on = None


def upgrade() -> None:
    # Keep the existing view shape for client compatibility, but return NULL
    # for every full-detail field. The preview is limited to title, provider,
    # location, category, deadline and official/source references.
    op.execute(
        """
        CREATE OR REPLACE VIEW public.catalog_public_discovery
        WITH (security_invoker = true)
        AS
        SELECT
            o.id,
            o.slug::text AS slug,
            o.title::text AS title,
            o.kind::text AS kind,
            o.provider_name::text AS provider_name,
            o.country_code::char(2) AS country_code,
            o.location_text,
            NULL::text AS description,
            NULL::text AS eligibility_summary,
            NULL::jsonb AS benefits,
            o.deadline,
            o.deadline_timezone::text AS deadline_timezone,
            o.official_url,
            o.original_source_url AS source_url,
            o.discovered_at,
            o.last_checked_at,
            o.verification_status::text AS verification_status,
            o.publication_status::text AS publication_status,
            NULL::jsonb AS required_documents,
            NULL::text AS application_url,
            NULL::timestamptz AS last_verified_at
        FROM public.opportunities AS o
        WHERE o.publication_status = 'published'
          AND o.verification_status = 'verified'
          AND o.archived_at IS NULL
          AND (o.deadline IS NULL OR o.deadline >= now())
          AND EXISTS (
              SELECT 1
              FROM public.sources AS s
              WHERE s.id = o.source_id
                AND s.approval_status = 'approved'
                AND s.permission_status = 'approved'
          )
        """
    )

    # Prevent bypassing the view by selecting sensitive detail columns from
    # the underlying opportunities table through the public Supabase roles.
    op.execute(
        """
        REVOKE SELECT (
            description,
            eligibility_summary,
            benefits,
            required_documents,
            application_url,
            last_verified_at
        ) ON TABLE public.opportunities FROM anon, authenticated
        """
    )
    op.execute(
        "GRANT SELECT ON TABLE public.catalog_public_discovery TO anon, authenticated"
    )


def downgrade() -> None:
    raise RuntimeError(
        "Account-gated opportunity details are forward-only; do not re-expose full records publicly."
    )

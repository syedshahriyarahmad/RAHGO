"""Keep expired opportunities out of public discovery and live counts.

Revision ID: 0011_active_catalogue
Revises: 0010_catalog_grants
"""
from alembic import op

revision = "0011_active_catalogue"
down_revision = "0010_catalog_grants"
branch_labels = None
depends_on = None


def upgrade() -> None:
    # Public discovery must not show an expired listing merely because its
    # publication and verification flags were not manually changed.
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
    op.execute(
        """
        CREATE OR REPLACE VIEW public.catalog_public_counts
        WITH (security_invoker = true)
        AS
        WITH categories(slug, name, opportunity_kind) AS (
            VALUES
              ('scholarships', 'Scholarships', 'scholarship'),
              ('internships', 'Internships', 'internship'),
              ('jobs', 'Jobs', 'job'),
              ('admissions', 'Admissions', 'admission'),
              ('fellowships', 'Fellowships', 'fellowship'),
              ('grants', 'Grants', 'grant'),
              ('research', 'Research', 'research'),
              ('courses', 'Courses', 'course'),
              ('competitions', 'Competitions', 'competition'),
              ('conferences', 'Conferences', 'conference')
        )
        SELECT
            c.slug,
            c.name,
            count(o.id) AS discovered_count,
            count(o.id) FILTER (
                WHERE o.publication_status = 'published'
                  AND o.verification_status = 'verified'
                  AND o.archived_at IS NULL
                  AND (o.deadline IS NULL OR o.deadline >= now())
            ) AS opportunity_count,
            0::bigint AS pending_review_count
        FROM categories AS c
        LEFT JOIN public.opportunities AS o
          ON o.kind = c.opportunity_kind
         AND o.publication_status = 'published'
         AND o.verification_status = 'verified'
         AND o.archived_at IS NULL
         AND (o.deadline IS NULL OR o.deadline >= now())
        GROUP BY c.slug, c.name
        """
    )
    op.execute(
        "GRANT SELECT ON TABLE public.catalog_public_discovery TO anon, authenticated"
    )
    op.execute(
        "GRANT SELECT ON TABLE public.catalog_public_counts TO anon, authenticated"
    )


def downgrade() -> None:
    raise RuntimeError(
        "Active catalogue filtering is forward-only; do not re-expose expired opportunities."
    )

"""Preserve admin review totals without exposing pending opportunity rows.

Revision ID: 0012_admin_counts
Revises: 0011_active_catalogue
"""
from alembic import op

revision = "0012_admin_counts"
down_revision = "0011_active_catalogue"
branch_labels = None
depends_on = None


def upgrade() -> None:
    # Keep this as a security-invoker aggregate view. Public API roles see only
    # rows allowed by opportunity RLS, so their pending count remains zero.
    # The trusted database/admin role can see the aggregate review totals,
    # without exposing pending opportunity records or fields.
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
            count(o.id) FILTER (
                WHERE o.publication_status = 'pending_review'
            ) AS pending_review_count
        FROM categories AS c
        LEFT JOIN public.opportunities AS o
          ON o.kind = c.opportunity_kind
        GROUP BY c.slug, c.name
        """
    )
    op.execute(
        "GRANT SELECT ON TABLE public.catalog_public_counts TO anon, authenticated"
    )


def downgrade() -> None:
    raise RuntimeError(
        "Admin-safe aggregate count semantics are forward-only; do not restore legacy catalogue reads."
    )

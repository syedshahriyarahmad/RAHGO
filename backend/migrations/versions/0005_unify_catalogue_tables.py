"""Unify the legacy public catalogue with the canonical admin tables.

Revision ID: 0005_unify_catalogue_tables
Revises: 0004_secure_alembic_version

The earlier catalogue tables contain approved/pending opportunity records, while
the admin APIs operate on the canonical SQLAlchemy tables. Copy the records into
the canonical tables, preserve the legacy tables for rollback, and point the
existing public view at the canonical source of truth.
"""
from __future__ import annotations

from alembic import op
import sqlalchemy as sa

revision = "0005_unify_catalogue_tables"
down_revision = "0004_secure_alembic_version"
branch_labels = None
depends_on = None


def upgrade() -> None:
    # Preserve catalogue-only public fields in the canonical opportunity model.
    op.add_column("opportunities", sa.Column("location_text", sa.Text(), nullable=True))
    op.add_column("opportunities", sa.Column("eligibility_summary", sa.Text(), nullable=True))

    # The legacy catalogue includes countries not yet present in the canonical
    # country directory (currently CN and KE). Import only missing entries.
    op.execute(
        """
        INSERT INTO public.countries (country_code, name, region, created_at)
        SELECT btrim(cc.code), cc.name, cc.region, now()
        FROM public.catalog_countries AS cc
        WHERE NOT EXISTS (
            SELECT 1 FROM public.countries AS c
            WHERE c.country_code = btrim(cc.code)
               OR lower(c.name) = lower(cc.name)
        )
        ON CONFLICT DO NOTHING
        """
    )

    # Copy the source approval state using the canonical vocabulary:
    # legacy "allowed" permission is equivalent to canonical "approved".
    # Keep collection_method=manual; migration must not silently enable crawlers.
    op.execute(
        """
        INSERT INTO public.sources (
            id, name, canonical_url, domain, source_type, collection_method,
            permission_status, approval_status, health_status, created_at, updated_at
        )
        SELECT
            cs.id, cs.name, cs.canonical_url, cs.domain, cs.source_type, 'manual',
            CASE WHEN cs.permission_status = 'allowed'
                 THEN 'approved' ELSE cs.permission_status END,
            cs.approval_status, cs.health_status, cs.created_at, now()
        FROM public.catalog_sources AS cs
        ON CONFLICT DO NOTHING
        """
    )

    # Move every opportunity into the canonical table. Previously approved
    # records remain public only when their verification state is also verified.
    # All other records remain in the admin review queue.
    op.execute(
        """
        INSERT INTO public.opportunities (
            id, title, slug, kind, provider_name, country_code, location_text,
            description, eligibility_summary, benefits, tuition_status,
            application_fee_status, compensation_status, deadline, deadline_timezone,
            official_url, original_source_url, source_id, source_type,
            discovered_at, last_checked_at, status, verification_status,
            publication_status, quality_flags, created_at, updated_at
        )
        SELECT
            co.id, co.title, co.slug, co.kind, co.provider_name,
            CASE WHEN c.country_code IS NOT NULL THEN btrim(co.country_code) ELSE NULL END,
            co.location_text, co.description, co.eligibility_summary,
            co.benefits::json, 'unknown', 'unknown', 'unknown',
            co.deadline, co.deadline_timezone,
            co.official_url, co.source_url, s.id, s.source_type,
            co.discovered_at, co.last_checked_at, 'open',
            co.verification_status,
            CASE
                WHEN co.publication_status = 'approved'
                 AND co.verification_status = 'verified' THEN 'published'
                WHEN co.publication_status IN ('rejected', 'archived')
                    THEN co.publication_status
                ELSE 'pending_review'
            END,
            '[]'::json, co.created_at, co.updated_at
        FROM public.catalog_opportunities AS co
        LEFT JOIN public.countries AS c
          ON c.country_code = btrim(co.country_code)
        LEFT JOIN public.sources AS s
          ON s.canonical_url = co.source_url
        ON CONFLICT DO NOTHING
        """
    )

    # The application tables were intentionally locked down by revision 0003.
    # Restore read-only access only for approved sources and verified/published
    # opportunities, with source approval checked by RLS as well as the view.
    op.execute(
        """
        CREATE POLICY rahgo_public_read_approved_sources
        ON public.sources
        FOR SELECT TO anon, authenticated
        USING (approval_status = 'approved' AND permission_status = 'approved')
        """
    )
    op.execute(
        """
        CREATE POLICY rahgo_public_read_verified_opportunities
        ON public.opportunities
        FOR SELECT TO anon, authenticated
        USING (
            publication_status = 'published'
            AND verification_status = 'verified'
            AND archived_at IS NULL
            AND EXISTS (
                SELECT 1 FROM public.sources AS s
                WHERE s.id = opportunities.source_id
                  AND s.approval_status = 'approved'
                  AND s.permission_status = 'approved'
            )
        )
        """
    )
    # Column-level grants keep private review notes, verification metadata and
    # internal account fields unavailable through the public Supabase REST API.
    op.execute(
        """
        GRANT SELECT (id, approval_status, permission_status)
        ON TABLE public.sources TO anon, authenticated
        """
    )
    op.execute(
        """
        GRANT SELECT (
            id, slug, title, kind, provider_name, country_code, location_text,
            description, eligibility_summary, benefits, deadline, deadline_timezone,
            official_url, original_source_url, discovered_at, last_checked_at,
            verification_status, publication_status, archived_at, source_id
        ) ON TABLE public.opportunities TO anon, authenticated
        """
    )

    # Keep the existing view name and column contract used by the public API.
    # It now reads the same canonical rows that the admin dashboard reviews.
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
            o.publication_status::text AS publication_status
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
        "Catalogue unification is forward-only. The legacy catalogue tables are "
        "retained for rollback; do not automatically delete or restore split reads."
    )

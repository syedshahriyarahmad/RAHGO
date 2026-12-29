"""Safely initialise or upgrade the dedicated RAHGO staging database.

A brand-new staging database cannot replay the historical migration chain:
the metadata bootstrap in 0001 reflects the current models, while later
historical migrations also expect legacy catalogue tables and pre-existing
columns. For an empty database this script creates the current model schema,
applies the reviewed public read policies and live catalogue views, and stamps
the current Alembic head atomically. Once bootstrapped, later executions use normal Alembic
upgrades.

This script is staging-only and never copies production data.
"""
from __future__ import annotations

import os
import sys
from urllib.parse import unquote, urlsplit

from alembic import command
from alembic.config import Config
from alembic.runtime.migration import MigrationContext
from alembic.script import ScriptDirectory
from sqlalchemy import create_engine, inspect, text

from app.models import Base


STAGING_PROJECT_REF = "olngbyceikhctzswiysd"


PUBLIC_DISCOVERY_VIEW = """
CREATE VIEW public.catalog_public_discovery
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



PUBLIC_COUNTS_VIEW = """
CREATE VIEW public.catalog_public_counts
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


def _normalise_database_url(value: str) -> str:
    if value.startswith("postgres://"):
        return value.replace("postgres://", "postgresql+psycopg://", 1)
    if value.startswith("postgresql://"):
        return value.replace("postgresql://", "postgresql+psycopg://", 1)
    return value


def _apply_empty_database_bootstrap(connection, script_directory: ScriptDirectory) -> None:
    expected_tables = set(Base.metadata.tables)
    existing_tables = set(inspect(connection).get_table_names(schema="public"))
    existing_managed_tables = sorted(expected_tables & existing_tables)
    if "alembic_version" in existing_tables or existing_managed_tables:
        raise RuntimeError(
            "Staging has a partial or existing application schema without a usable Alembic baseline; "
            "refusing to overwrite it."
        )

    existing_catalog_objects = connection.execute(
        text(
            """
            SELECT c.relname
            FROM pg_class AS c
            JOIN pg_namespace AS n ON n.oid = c.relnamespace
            WHERE n.nspname = 'public'
              AND c.relname LIKE 'catalog_%'
            ORDER BY c.relname
            """
        )
    ).scalars().all()
    if existing_catalog_objects:
        raise RuntimeError(
            "Staging contains legacy catalogue objects without an Alembic baseline; "
            "refusing to overwrite them: " + ", ".join(existing_catalog_objects)
        )

    current_user = connection.execute(text("SELECT current_user")).scalar_one()
    if current_user != "postgres":
        raise RuntimeError(
            "The staging database connection must use the Supabase postgres database role "
            "to apply the reviewed RLS and default-privilege settings."
        )

    roles = set(
        connection.execute(
            text("SELECT rolname FROM pg_roles WHERE rolname IN ('anon', 'authenticated', 'postgres')")
        ).scalars().all()
    )
    if roles != {"anon", "authenticated", "postgres"}:
        raise RuntimeError("The staging database is missing one or more required Supabase database roles.")

    # Keep unqualified SQLAlchemy metadata objects in the intended public schema.
    connection.execute(text("SET LOCAL search_path TO public"))

    # Supabase defaults must not grant API roles access to tables created later.
    connection.execute(
        text(
            "ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public "
            "REVOKE ALL ON TABLES FROM PUBLIC, anon, authenticated"
        )
    )
    connection.execute(
        text(
            "ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public "
            "REVOKE ALL ON SEQUENCES FROM PUBLIC, anon, authenticated"
        )
    )
    connection.execute(
        text(
            "ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public "
            "REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC, anon, authenticated"
        )
    )

    # The database is empty, so metadata creation is a clean baseline rather
    # than an attempt to replay historical migrations against a current model.
    Base.metadata.create_all(bind=connection)

    preparer = connection.dialect.identifier_preparer
    for table_name in sorted(expected_tables):
        quoted_table = preparer.quote(table_name)
        connection.execute(text(f"ALTER TABLE public.{quoted_table} ENABLE ROW LEVEL SECURITY"))
        connection.execute(
            text(
                f"REVOKE ALL PRIVILEGES ON TABLE public.{quoted_table} "
                "FROM PUBLIC, anon, authenticated"
            )
        )

    # Preserve the same approved-source and verified-opportunity row boundary
    # used by the production catalogue migrations.
    connection.execute(
        text(
            """
            CREATE POLICY rahgo_public_read_approved_sources
            ON public.sources
            FOR SELECT TO anon, authenticated
            USING (approval_status = 'approved' AND permission_status = 'approved')
            """
        )
    )
    connection.execute(
        text(
            """
            CREATE POLICY rahgo_public_read_verified_opportunities
            ON public.opportunities
            FOR SELECT TO anon, authenticated
            USING (
                publication_status = 'published'
                AND verification_status = 'verified'
                AND archived_at IS NULL
                AND EXISTS (
                    SELECT 1
                    FROM public.sources AS s
                    WHERE s.id = opportunities.source_id
                      AND s.approval_status = 'approved'
                      AND s.permission_status = 'approved'
                )
            )
            """
        )
    )

    connection.execute(
        text(
            """
            GRANT SELECT (id, approval_status, permission_status)
            ON TABLE public.sources TO anon, authenticated
            """
        )
    )
    connection.execute(
        text(
            """
            GRANT SELECT (
                id, slug, title, kind, provider_name, country_code, location_text,
                description, eligibility_summary, benefits, deadline, deadline_timezone,
                official_url, original_source_url, discovered_at, last_checked_at,
                verification_status, publication_status, archived_at, source_id,
                required_documents, application_url, last_verified_at
            ) ON TABLE public.opportunities TO anon, authenticated
            """
        )
    )

    connection.execute(text(PUBLIC_DISCOVERY_VIEW))
    connection.execute(
        text(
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
    )
    connection.execute(
        text("GRANT SELECT ON TABLE public.catalog_public_discovery TO anon, authenticated")
    )
    connection.execute(text(PUBLIC_COUNTS_VIEW))
    connection.execute(
        text("GRANT SELECT ON TABLE public.catalog_public_counts TO anon, authenticated")
    )

    # The schema creation, security boundary, public view, and Alembic baseline
    # are committed together; a failed bootstrap leaves the database unchanged.
    MigrationContext.configure(connection).stamp(script_directory, "head")
    connection.execute(text("ALTER TABLE public.alembic_version ENABLE ROW LEVEL SECURITY"))
    connection.execute(
        text(
            "REVOKE ALL PRIVILEGES ON TABLE public.alembic_version "
            "FROM PUBLIC, anon, authenticated"
        )
    )


def main() -> int:
    raw_database_url = os.getenv("DATABASE_URL", "").strip()
    if not raw_database_url:
        print("ERROR: DATABASE_URL is not configured.")
        return 2
    parsed_url = urlsplit(raw_database_url)
    database_host = (parsed_url.hostname or "").lower()
    database_user = unquote(parsed_url.username or "").lower()
    if STAGING_PROJECT_REF not in database_host and STAGING_PROJECT_REF not in database_user:
        print("ERROR: DATABASE_URL hostname or username does not identify the dedicated RAHGO staging project.")
        return 2

    config = Config("alembic.ini")
    script_directory = ScriptDirectory.from_config(config)
    heads = script_directory.get_heads()
    if len(heads) != 1:
        print("ERROR: expected exactly one Alembic migration head.")
        return 2

    engine = create_engine(_normalise_database_url(raw_database_url), pool_pre_ping=True)
    try:
        with engine.connect() as connection:
            connection.execute(text("SELECT 1"))
            current_tables = set(inspect(connection).get_table_names(schema="public"))

        if "alembic_version" in current_tables:
            with engine.connect() as connection:
                current_revisions = set(
                    connection.execute(
                        text("SELECT version_num FROM public.alembic_version")
                    ).scalars().all()
                )
            supported_baselines = (
                {"0009_public_listing_requirements"},
                {"0010_catalog_grants"},
                {"0011_active_catalogue"},
                {"0012_admin_counts"},
                {heads[0]},
            )
            if current_revisions not in supported_baselines:
                print(
                    "ERROR: staging has an unsupported or incomplete Alembic state; "
                    "automatic recovery is intentionally disabled."
                )
                return 1
            command.upgrade(config, "head")
            print("OK: pending Alembic migrations were applied to the dedicated staging database.")
            return 0

        with engine.begin() as connection:
            _apply_empty_database_bootstrap(connection, script_directory)

        print(
            "OK: empty staging database initialised from current application metadata, "
            "protected with RLS and minimal public catalogue grants, and stamped at repository head."
        )
        return 0
    except Exception as exc:
        # Avoid printing SQLAlchemy connection strings, passwords, or driver
        # diagnostics that may contain sensitive connection details.
        print(f"ERROR: staging schema preparation failed ({type(exc).__name__}).")
        return 1
    finally:
        engine.dispose()


if __name__ == "__main__":
    sys.exit(main())

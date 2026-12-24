""""Verify the RAHGO application schema and its Supabase access controls.

This command never prints DATABASE_URL or credentials.
"""
from __future__ import annotations

import os
import sys

from sqlalchemy import create_engine, inspect, text

from app.models import Base


def main() -> int:
    database_url = os.getenv("DATABASE_URL", "").strip()
    if not database_url:
        print("ERROR: DATABASE_URL is not configured.")
        return 2

    if database_url.startswith("postgres://"):
        database_url = database_url.replace("postgres://", "postgresql+psycopg://", 1)
    elif database_url.startswith("postgresql://"):
        database_url = database_url.replace("postgresql://", "postgresql+psycopg://", 1)

    engine = create_engine(database_url, pool_pre_ping=True)
    try:
        with engine.connect() as connection:
            connection.execute(text("SELECT 1"))
            inspector = inspect(connection)
            actual = set(inspector.get_table_names())
            expected = set(Base.metadata.tables)
            missing = sorted(expected - actual)
            if missing:
                print(f"ERROR: schema incomplete; {len(missing)} of {len(expected)} application tables are missing:")
                for table in missing:
                    print(f"- {table}")
                return 1

            if "alembic_version" not in actual:
                print("ERROR: alembic_version table is missing; migration state cannot be verified.")
                return 1

            revisions = connection.execute(text("SELECT version_num FROM alembic_version")).scalars().all()
            if not revisions:
                print("ERROR: no Alembic revision is recorded.")
                return 1

            # The Alembic version table is outside SQLAlchemy Base.metadata,
            # but it is still in the exposed public schema and must be private.
            protected_tables = expected | {"alembic_version"}
            insecure_tables: list[str] = []
            access_check = text(
                """
                SELECT c.relrowsecurity AS rls_enabled,
                       has_table_privilege('anon', format('%I.%I', 'public', CAST(:table_name AS text)), 'SELECT')
                           OR has_table_privilege('anon', format('%I.%I', 'public', CAST(:table_name AS text)), 'INSERT')
                           OR has_table_privilege('anon', format('%I.%I', 'public', CAST(:table_name AS text)), 'UPDATE')
                           OR has_table_privilege('anon', format('%I.%I', 'public', CAST(:table_name AS text)), 'DELETE')
                           OR has_table_privilege('authenticated', format('%I.%I', 'public', CAST(:table_name AS text)), 'SELECT')
                           OR has_table_privilege('authenticated', format('%I.%I', 'public', CAST(:table_name AS text)), 'INSERT')
                           OR has_table_privilege('authenticated', format('%I.%I', 'public', CAST(:table_name AS text)), 'UPDATE')
                           OR has_table_privilege('authenticated', format('%I.%I', 'public', CAST(:table_name AS text)), 'DELETE')
                           AS exposed_to_api_roles
                FROM pg_class AS c
                JOIN pg_namespace AS n ON n.oid = c.relnamespace
                WHERE n.nspname = 'public' AND c.relname = :table_name
                """
            )
            for table_name in sorted(protected_tables):
                row = connection.execute(access_check, {"table_name": table_name}).mappings().one()
                if not row["rls_enabled"] or row["exposed_to_api_roles"]:
                    insecure_tables.append(table_name)

            if insecure_tables:
                print("ERROR: protected tables are missing RLS or have grants to anon/authenticated:")
                for table in insecure_tables:
                    print(f"- {table}")
                return 1

            # The opportunity RLS policy checks catalog_sources in an EXISTS
            # subquery. The public roles need SELECT on that table, but its own
            # RLS policy must continue to expose approved + allowed sources only.
            catalog_source_access = connection.execute(
                text(
                    """
                    SELECT c.relrowsecurity AS rls_enabled,
                           has_table_privilege('anon', 'public.catalog_sources', 'SELECT') AS anon_select,
                           has_table_privilege('authenticated', 'public.catalog_sources', 'SELECT') AS authenticated_select
                    FROM pg_class AS c
                    JOIN pg_namespace AS n ON n.oid = c.relnamespace
                    WHERE n.nspname = 'public' AND c.relname = 'catalog_sources'
                    """
                )
            ).mappings().one_or_none()
            if catalog_source_access is None:
                print("ERROR: public.catalog_sources is missing.")
                return 1
            if not catalog_source_access["rls_enabled"] or not catalog_source_access["anon_select"] or not catalog_source_access["authenticated_select"]:
                print("ERROR: catalog_sources must keep RLS enabled and grant SELECT to anon/authenticated for the opportunity source policy.")
                return 1

            # Security-invoker views preserve the underlying RLS policies.
            view_security = connection.execute(
                text(
                    """
                    SELECT c.relname, COALESCE(c.reloptions @> ARRAY['security_invoker=true'], false) AS security_invoker
                    FROM pg_class AS c
                    JOIN pg_namespace AS n ON n.oid = c.relnamespace
                    WHERE n.nspname = 'public'
                      AND c.relkind = 'v'
                      AND c.relname IN ('catalog_public_counts', 'catalog_public_discovery')
                    """
                )
            ).mappings().all()
            secure_views = {row["relname"] for row in view_security if row["security_invoker"]}
            if secure_views != {"catalog_public_counts", "catalog_public_discovery"}:
                print("ERROR: public catalog views must exist with security_invoker=true.")
                return 1

            # Exercise the real public role, not just the database owner. This
            # catches missing grants or policy subquery permission errors.
            try:
                connection.execute(text("SET LOCAL ROLE anon"))
                connection.execute(text("SELECT COUNT(*) FROM public.catalog_public_counts")).scalar_one()
                connection.execute(text("SELECT COUNT(*) FROM public.catalog_public_discovery")).scalar_one()
                connection.execute(text("RESET ROLE"))
            except Exception as exc:
                print(f"ERROR: public anon role cannot read the restricted catalog views: {type(exc).__name__}.")
                return 1

            print(
                f"OK: PostgreSQL is reachable; all {len(expected)} application tables and the Alembic version table exist, "
                "RLS is enabled, application tables are private, and the public catalog views pass an anon-role read test."
            )
            print("Alembic revision(s): " + ", ".join(sorted(revisions)))
            return 0
    finally:
        engine.dispose()


if __name__ == "__main__":
    sys.exit(main())

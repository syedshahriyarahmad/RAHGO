"""Verify the RAHGO application schema and its Supabase access controls.

This command never prints DATABASE_URL or credentials.
"""
from __future__ import annotations

import os
import sys

from alembic.config import Config
from alembic.script import ScriptDirectory
from sqlalchemy import create_engine, inspect, text

from app.models import Base


PUBLIC_COLUMN_GRANTS = {
    "sources": {"id", "approval_status", "permission_status"},
    "opportunities": {
        "id",
        "slug",
        "title",
        "kind",
        "provider_name",
        "country_code",
        "location_text",
        "deadline",
        "deadline_timezone",
        "official_url",
        "original_source_url",
        "discovered_at",
        "last_checked_at",
        "verification_status",
        "publication_status",
        "archived_at",
        "source_id",
    },
}


def _normalise_database_url(value: str) -> str:
    if value.startswith("postgres://"):
        return value.replace("postgres://", "postgresql+psycopg://", 1)
    if value.startswith("postgresql://"):
        return value.replace("postgresql://", "postgresql+psycopg://", 1)
    return value


def _check_column_grants(connection, table_name: str, allowed_columns: set[str]) -> list[str]:
    table = Base.metadata.tables[table_name]
    problems: list[str] = []
    privilege_query = text(
        """
        SELECT has_column_privilege(
            :role_name,
            :qualified_table,
            :column_name,
            :privilege_name
        )
        """
    )
    for role_name in ("anon", "authenticated"):
        for column in table.columns:
            for privilege_name in ("SELECT", "INSERT", "UPDATE", "REFERENCES"):
                has_privilege = connection.execute(
                    privilege_query,
                    {
                        "role_name": role_name,
                        "qualified_table": f"public.{table_name}",
                        "column_name": column.name,
                        "privilege_name": privilege_name,
                    },
                ).scalar_one()
                should_have_privilege = privilege_name == "SELECT" and column.name in allowed_columns
                if bool(has_privilege) != should_have_privilege:
                    state = "missing" if should_have_privilege else "unexpected"
                    problems.append(
                        f"{role_name}: {state} {privilege_name} privilege on {table_name}.{column.name}"
                    )
    return problems


def main() -> int:
    raw_database_url = os.getenv("DATABASE_URL", "").strip()
    if not raw_database_url:
        print("ERROR: DATABASE_URL is not configured.")
        return 2

    engine = create_engine(_normalise_database_url(raw_database_url), pool_pre_ping=True)
    try:
        with engine.connect() as connection:
            connection.execute(text("SELECT 1"))
            inspector = inspect(connection)
            actual = set(inspector.get_table_names(schema="public"))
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

            revisions = set(
                connection.execute(text("SELECT version_num FROM public.alembic_version")).scalars().all()
            )
            if not revisions:
                print("ERROR: no Alembic revision is recorded.")
                return 1

            config = Config("alembic.ini")
            expected_heads = set(ScriptDirectory.from_config(config).get_heads())
            if revisions != expected_heads:
                print(
                    "ERROR: database migration revision does not match repository head. "
                    f"Database: {', '.join(sorted(revisions))}; "
                    f"repository head: {', '.join(sorted(expected_heads))}."
                )
                return 1

            # Application tables, including Alembic metadata, must not have
            # table-level API privileges. The two public catalogue dependencies
            # receive only narrowly scoped column-level SELECT grants below.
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
                           OR has_table_privilege('anon', format('%I.%I', 'public', CAST(:table_name AS text)), 'TRUNCATE')
                           OR has_table_privilege('authenticated', format('%I.%I', 'public', CAST(:table_name AS text)), 'TRUNCATE')
                           OR has_table_privilege('anon', format('%I.%I', 'public', CAST(:table_name AS text)), 'REFERENCES')
                           OR has_table_privilege('authenticated', format('%I.%I', 'public', CAST(:table_name AS text)), 'REFERENCES')
                           OR has_table_privilege('anon', format('%I.%I', 'public', CAST(:table_name AS text)), 'TRIGGER')
                           OR has_table_privilege('authenticated', format('%I.%I', 'public', CAST(:table_name AS text)), 'TRIGGER')
                           AS exposed_to_api_roles
                FROM pg_class AS c
                JOIN pg_namespace AS n ON n.oid = c.relnamespace
                WHERE n.nspname = 'public' AND c.relname = :table_name
                """
            )
            for table_name in sorted(protected_tables):
                row = connection.execute(access_check, {"table_name": table_name}).mappings().one_or_none()
                if row is None or not row["rls_enabled"] or row["exposed_to_api_roles"]:
                    insecure_tables.append(table_name)

            if insecure_tables:
                print("ERROR: protected tables are missing RLS or have table-level grants to anon/authenticated:")
                for table in insecure_tables:
                    print(f"- {table}")
                return 1

            column_grant_problems: list[str] = []
            for table_name, allowed_columns in PUBLIC_COLUMN_GRANTS.items():
                column_grant_problems.extend(
                    _check_column_grants(connection, table_name, allowed_columns)
                )
            if column_grant_problems:
                print("ERROR: public catalogue column grants do not match the reviewed allowlist:")
                for problem in column_grant_problems:
                    print(f"- {problem}")
                return 1

            # Public discovery must be a security-invoker view so its queries
            # continue to enforce the underlying table RLS policies.
            view_security = connection.execute(
                text(
                    """
                    SELECT c.relname,
                           COALESCE(c.reloptions @> ARRAY['security_invoker=true'], false) AS security_invoker
                    FROM pg_class AS c
                    JOIN pg_namespace AS n ON n.oid = c.relnamespace
                    WHERE n.nspname = 'public'
                      AND c.relkind = 'v'
                      AND c.relname IN ('catalog_public_discovery', 'catalog_public_counts')
                    """
                )
            ).mappings().all()
            secured_views = {
                row["relname"] for row in view_security if row["security_invoker"]
            }
            required_views = {"catalog_public_discovery", "catalog_public_counts"}
            if secured_views != required_views:
                missing_views = sorted(required_views - secured_views)
                print(
                    "ERROR: public catalogue views must exist with security_invoker=true: "
                    + ", ".join(missing_views)
                )
                return 1

            # The trusted database role must receive accurate aggregate
            # review totals, while API roles remain restricted by opportunity RLS.
            pending_count_from_view = connection.execute(
                text("SELECT COALESCE(SUM(pending_review_count), 0) FROM public.catalog_public_counts")
            ).scalar_one()
            pending_count_in_table = connection.execute(
                text("SELECT COUNT(*) FROM public.opportunities WHERE publication_status = 'pending_review'")
            ).scalar_one()
            if pending_count_from_view != pending_count_in_table:
                print(
                    "ERROR: admin pending-review aggregate does not match the canonical opportunities table."
                )
                return 1

            public_detail_leaks = connection.execute(
                text(
                    """
                    SELECT COUNT(*)
                    FROM public.catalog_public_discovery
                    WHERE description IS NOT NULL
                       OR eligibility_summary IS NOT NULL
                       OR benefits IS NOT NULL
                       OR required_documents IS NOT NULL
                       OR application_url IS NOT NULL
                       OR last_verified_at IS NOT NULL
                    """
                )
            ).scalar_one()
            if public_detail_leaks:
                print("ERROR: the public catalogue exposes full opportunity detail fields.")
                return 1

            # Exercise both public and signed-in API roles against both live
            # views, not just the database owner. Pending review records remain
            # hidden by the underlying opportunity RLS policy.
            for role_name in ("anon", "authenticated"):
                try:
                    connection.execute(text(f"SET LOCAL ROLE {role_name}"))
                    connection.execute(
                        text("SELECT COUNT(*) FROM public.catalog_public_discovery")
                    ).scalar_one()
                    connection.execute(
                        text("SELECT COUNT(*) FROM public.catalog_public_counts")
                    ).scalar_one()
                    connection.execute(text("RESET ROLE"))
                except Exception as exc:
                    print(
                        f"ERROR: {role_name} role cannot read the restricted public catalogue views: "
                        f"{type(exc).__name__}."
                    )
                    return 1

            print(
                f"OK: PostgreSQL is reachable; all {len(expected)} application tables and the Alembic version table "
                "exist at repository head, RLS is enabled, application tables have no table-level API grants, "
                "public column grants match the allowlist, and anon/authenticated can read the security-invoker catalogue view."
            )
            print("Alembic revision(s): " + ", ".join(sorted(revisions)))
            return 0
    finally:
        engine.dispose()


if __name__ == "__main__":
    sys.exit(main())

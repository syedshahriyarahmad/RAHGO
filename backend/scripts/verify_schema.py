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
            actual = set(inspect(connection).get_table_names())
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

            print(
                f"OK: PostgreSQL is reachable; all {len(expected)} application tables and the Alembic version table exist, "
                "RLS is enabled, and anon/authenticated have no direct table privileges."
            )
            print("Alembic revision(s): " + ", ".join(sorted(revisions)))
            return 0
    finally:
        engine.dispose()


if __name__ == "__main__":
    sys.exit(main())

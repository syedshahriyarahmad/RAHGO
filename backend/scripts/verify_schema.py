"""Verify that the complete RAHGO SQLAlchemy schema exists after Alembic migration.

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

            print(f"OK: PostgreSQL is reachable and all {len(expected)} RAHGO application tables exist.")
            print("Alembic revision(s): " + ", ".join(sorted(revisions)))
            return 0
    finally:
        engine.dispose()


if __name__ == "__main__":
    sys.exit(main())

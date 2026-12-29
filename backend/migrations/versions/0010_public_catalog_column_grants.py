"""Grant the new public-discovery columns through the security-invoker view.

Revision ID: 0010_catalog_grants
Revises: 0009_public_listing_requirements
"""
from alembic import op

# Keep revision identifiers at or below the 32-character Alembic version
# column limit used by the existing production database.
revision = "0010_catalog_grants"
down_revision = "0009_public_listing_requirements"
branch_labels = None
depends_on = None


def upgrade() -> None:
    # security_invoker views run with the caller's table privileges. The
    # expanded 0009 view therefore needs explicit column SELECT grants.
    # These are public application fields; private review and verification
    # notes remain ungranted.
    op.execute(
        """
        GRANT SELECT (required_documents, application_url, last_verified_at)
        ON TABLE public.opportunities TO anon, authenticated
        """
    )


def downgrade() -> None:
    raise RuntimeError(
        "Public catalogue column grants are forward-only; revoke them only in a separately reviewed security migration."
    )

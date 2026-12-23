# RAHGO backend readiness and first deployment

This checklist is for the private development environment. Do not deploy the backend or publish the site as part of this checklist.

## Required database connection

The FastAPI backend uses SQLAlchemy models in `backend/app/models.py`. The public catalog tables (`catalog_*`) are a separate data model and do not replace the backend's application tables.

Configure the following as a **server-only encrypted** environment variable on the Vercel project `rahgo-api`:

- `DATABASE_URL`: Supabase PostgreSQL connection string, using the pooler/session connection details recommended by Supabase for the chosen runtime. Keep the password private. Do not use a `NEXT_PUBLIC_` variable and do not commit it to Git.

After the variable is saved, the reviewed Alembic migration must be run against the database. The initial revision creates the tables described by SQLAlchemy metadata. Verify the expected table set and foreign keys before enabling account, admin, organization, document, or payment endpoints. Never run `alembic downgrade base` on a database containing user data.

## Backend administrator security

The backend requires these server-only secrets:

- `RAHGO_ADMIN_JWT_SECRET` (at least 32 characters)
- `RAHGO_RATE_LIMIT_SECRET` (at least 32 characters)
- `RAHGO_TOTP_ENCRYPTION_KEY` (a valid Fernet key)
- `RAHGO_ADMIN_BOOTSTRAP_TOKEN` (at least 32 random characters; temporary, one-time use)

The first administrator is created only through `POST /api/v1/admin/auth/bootstrap`, with the bootstrap token in the `X-Rahgo-Bootstrap-Token` header. The route refuses to run if an administrator already exists. After bootstrap: sign in, enroll and confirm TOTP MFA, then remove `RAHGO_ADMIN_BOOTSTRAP_TOKEN` from the Vercel environment. Never put the bootstrap token or administrator password in source control, browser code, or chat.

## Email delivery

User registration, verification, resend-verification, password reset and reset confirmation use SMTP. Configure these server-only variables with a provider account that supports SMTP:

- `SMTP_HOST`
- `SMTP_PORT` (normally 587 for STARTTLS)
- `SMTP_USERNAME`
- `SMTP_PASSWORD`
- `SMTP_FROM` (a sender identity verified with the provider)
- `SMTP_USE_SSL` (`false` for STARTTLS on port 587; `true` only for an SSL SMTP endpoint)
- `RAHGO_PUBLIC_APP_URL` (the canonical HTTPS website URL)

Do not claim email verification or password reset works until a real message has been delivered and the one-time link has been tested. Provider free tiers, domain verification, and sending limits vary; do not enable a paid plan without explicit approval.

## Free-first infrastructure status

- PostgreSQL: use the existing Supabase project. No additional database should be created.
- Private documents: use private object storage only. The storage bucket, service credentials, upload limits, signed-link expiry and access policies must be configured and tested before document upload is enabled. Never make student documents public.
- Background jobs: Celery requires a reachable Redis-compatible broker. Until a free broker is configured and tested, keep scheduled discovery, reminders, and mail jobs disabled rather than silently dropping work.
- Search: PostgreSQL remains the source of truth. Meilisearch is optional until a free, reachable instance is configured; the application must not report external indexing as active when it is unavailable.
- AI discovery: keep disabled unless a permitted, cost-free execution route is explicitly configured. All discovered records remain pending human review.

## Readiness checks

`GET /api/v1/health` reports database connectivity, schema completeness and administrator security readiness. A successful HTTP response alone is not enough: `status` must be `healthy`, `schema_ready` must be true, and the expected backend tables must be present.

Before any production deployment, run backend tests, frontend build, database migration checks, authentication tests, bootstrap/MFA tests, email delivery tests, document privacy tests, and a manual smoke test of the public and admin APIs. Deployment requires the owner's separate approval.

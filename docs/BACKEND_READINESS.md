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


## Cross-site connection and session audit (23 December 2026)

The web frontend and FastAPI backend use different Vercel hostnames. The following code-level issues were addressed on `backend-hardening`:

- Browser API calls across authentication, student dashboard, admin workspace, organization workspace, opportunity discovery/actions, comparison, CMS, newsletter and homepage catalogue now use a shared network diagnostic wrapper. A browser-level network/CORS failure reports the affected service host and likely causes instead of only exposing the generic `Failed to fetch` message.
- The native app API client now includes the configured API host in connection errors.
- Student and administrator session cookies now default to `SameSite=None; Secure`, required for cross-site browser requests to a separately hosted API. Local HTTP development can explicitly opt into `SameSite=Lax` with secure cookies disabled.
- The API readiness check now validates that the MFA encryption setting is a real Fernet key, not merely a long string.
- Tests were added for the cookie policy and valid/invalid MFA key readiness.

### Verification

- GitHub Actions run `51339503439` passed all three jobs on commit `a72feba85cca0309099bcbc6b959d188daf90654`: backend tests, Next.js production build, and Android/iOS Expo exports.
- Two later commits adjust the network helper for server-render safety and document environment setup; they are not included in that completed run and still need a fresh CI run.
- The live production API deployment remains on commit `020091f98fad8083667ab445445e74a252d02b63`, which is 68 commits behind the current hardening branch. Its health endpoint previously returned HTTP 500 / `FUNCTION_INVOCATION_FAILED`. Vercel's retained runtime logs did not provide a traceback, so the exact exception is not established.
- The branch preview health endpoint previously returned HTTP 200 with degraded readiness because `DATABASE_URL` was absent.
- Current Supabase public schema contains only four catalogue tables; the backend's 59 application tables are not installed.
- The backend Vercel environment still has no `DATABASE_URL`. A temporary encrypted `RAHGO_ADMIN_BOOTSTRAP_TOKEN` has since been configured server-side for all environments; do not use it until the application schema is migrated and a verified API deployment is available. SMTP and private document-storage/ClamAV services are not configured.

### Release blockers

The code changes above improve diagnostics and session-cookie behavior but do not make the production API operational by themselves. Before administrator or student accounts can work:

1. Add the Supabase PostgreSQL connection URI as server-only Vercel variable `DATABASE_URL`.
2. Add the same URI as GitHub Actions secret `RAHGO_DATABASE_URL`.
3. Run the manually gated, reviewed Alembic migration workflow and verify all 59 tables and RLS.
4. The temporary bootstrap token is already stored as an encrypted Vercel environment variable. After the API is deployed against the migrated database, create the first administrator, enroll and confirm MFA, then immediately remove the temporary token.
5. Configure SMTP before enabling registration, verification and password recovery.
6. Deploy only after the owner explicitly authorizes it. No deployment, merge or production alias change is authorized by this audit.


## Additional security hardening (23 December 2026)

- First-admin bootstrap now uses the same hashed-IP and hashed-email rate-limit ledger as administrator login. Failed token, duplicate-bootstrap and invalid-password attempts are recorded without storing raw IP/email values in the rate-limit fields.
- PostgreSQL advisory transaction locking serializes concurrent first-admin bootstrap requests, preventing two simultaneous requests from both provisioning the initial administrator.
- Document upload completion now reads the stored object back and validates its actual file signature/structure before marking the upload complete. A mismatched or invalid file is rejected and deletion is attempted.
- Malware scanning remains fail-closed: ClamAV is not configured, so uploaded documents cannot be downloaded until a worker with a reachable scanner marks them clean. These code changes do not configure a scanner or make document upload operational.
- Latest security changes are on this branch only. They are not in production until a verified release is deployed.

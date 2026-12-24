# RAHGO API

FastAPI backend for RAHGO web and mobile clients.

## Implemented in source code

- PostgreSQL / SQLAlchemy models and Alembic bootstrap migration for opportunity discovery, scholarships, admissions, university directories, users, organization membership, source evidence, review records, agents, payments metadata, CMS, notifications, documents and audit history.
- Public read APIs for opportunities, universities, study programmes, countries and search. Public listing results are filtered to published/non-archived records; university/programme records require publication and verification.
- User account APIs for registration, email verification/resend, login/logout, password reset and sessions. Argon2id passwords, hashed opaque tokens, time-limited verification/reset links, rate limiting and HttpOnly secure cookies.
- User workspace APIs for profile, saved listings, applications, reminders, search alerts, notifications and dashboard overview. Data is scoped to the authenticated user.
- Organization registration, own-organization listing and opportunity submission. Submissions remain pending review and unverified.
- Separate administrator authentication/session, TOTP MFA enrollment, RBAC dependencies, first-admin bootstrap CLI, overview, opportunity review, field evidence, publish/reject, source management, organization review, user status and audit APIs.
- Publication gate requiring an active MFA administrator, publish permission, approved source/collection permission, and verified field values before a listing can be published.
- Approved HTTPS RSS/public API source connector and Meilisearch index adapter; index writes are queued only after publication and results are rechecked against PostgreSQL.
- Celery workers for approved RSS candidate collection, deadline expiry, search-index outbox processing and private document malware scans.
- Private S3-compatible document upload/download/delete APIs. Presigned uploads are short-lived and owner-scoped; Supabase-managed encryption at rest is used, and downloads remain blocked until ClamAV marks the file clean.
- Local Docker stack for PostgreSQL, Redis, Meilisearch, MinIO, FastAPI, Celery worker/beat and optional ClamAV.

## Backend setup

1. Copy `.env.example` to `.env` (this file is gitignored).
2. Generate distinct secrets for PostgreSQL, Redis, MinIO, the MinIO local test-only KMS key, MEILI, auth rate limiting and TOTP encryption.
3. Configure SMTP before testing registration, and set `RAHGO_BOOTSTRAP_SECRET`, `RAHGO_SUPER_ADMIN_EMAIL`, `RAHGO_SUPER_ADMIN_NAME`, `RAHGO_SUPER_ADMIN_PASSWORD` for the first-admin bootstrap.
4. Start the local service stack from the repo root: `docker compose --profile security --env-file backend/.env up --build`.
5. The API startup applies Alembic and seeds country/language/source references only. It does not add fictitious scholarships or universities.
6. Bootstrap the first Super Admin once from a backend shell: `python -m scripts.bootstrap_super_admin`. Enter the configured one-time secret at the prompt, then remove bootstrap secret/confirmation/initial password from the environment. Sign in and enroll MFA.
7. Open `http://localhost:8000/docs` for the API contract.

## Important operational boundaries

- This backend code is committed but is not yet deployed to a public production API. A production PostgreSQL, Redis/worker, Meilisearch, private encrypted object store, SMTP, ClamAV and secrets must be provisioned and tested.
- A missing DB or storage config fails closed with 503. A missing ClamAV service leaves documents pending scan; they cannot be downloaded.
- Local MinIO uses a static KMS key only for local testing/evaluation. Do not use this static key in production. Production must use managed KMS/server-side encryption, private bucket policy and exact-origin CORS.
- No real opportunity or university records are included; the seed script only creates reference data and source candidates. Official source permissions must be reviewed before collection.
- The TinyFish integration remains a read-only adapter; AI agent scheduling/extraction/eligibility/duplicate/translation/recommendation orchestration is not fully operational yet.
- Payments, complete CMS/SEO/admin settings controls, organization billing, complete translations/RTL, mobile Expo app, secure document retention/restore workflow and full deployment are still unfinished.

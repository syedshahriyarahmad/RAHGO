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

## Production status — checked 30 December 2026

The production API's last direct health check reported the core database, application schema and administrator security as healthy. Detailed readiness fields are intentionally not a public diagnostic contract; use protected operational checks for service-level diagnosis.

- PostgreSQL and the application schema are connected in production.
- SMTP settings are present and the API reported email delivery configured. Real OTP/password-reset inbox delivery still needs an end-to-end test.
- The private Supabase S3-compatible document bucket is configured. Document uploads remain disabled because ClamAV is not reachable and the Redis/Celery worker/scheduler pipeline is not running.
- PostgreSQL-backed catalogue search is available. Meilisearch is an optional accelerator and is not required for the current search fallback.
- Redis, Celery worker and Celery Beat are not running as production services. Scheduled source collection, reminders and malware scanning are not operational.
- OpenAI execution and TinyFish remain disabled/not configured to preserve the free-only budget. Discovery must not publish records automatically; all new candidates remain subject to human administrator review.
- Payments and checkout remain disabled.
- The current branch preview has no verified staging database connection/schema. Never run a preview migration against the production database.

The repair branch is not a production release until CI and staging verification pass and the resulting production deployment is checked. A READY deployment alone does not prove that external integrations or background processes are operational.

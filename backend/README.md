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

## Production status — checked 24 December 2026

- The FastAPI backend is deployed on Vercel Hobby. Its latest production deployment is READY; the live health endpoint previously confirmed PostgreSQL connectivity and a complete application schema. The production deployment still runs the pre-repair commit until this repair branch is reviewed and merged.
- The Supabase Free project is active. The database contains 17 catalogue records: 9 are approved and verified for public discovery, and 8 remain pending review and unverified. The public API must read only the restricted `catalog_public_discovery` view.
- The database currently contains 0 registered users and 0 administrator accounts. First-admin bootstrap has not been completed.
- The frontend has a configured public FastAPI base URL. A production frontend release has not been re-verified as part of this backend repair.
- The private Supabase Storage bucket and server-side S3 credentials are configured. The S3 adapter has been corrected in the repair branch to avoid unsupported AWS SSE request headers. A real upload/readback test against production has not yet been completed.
- SMTP environment variables are not configured. Registration, email verification, password-reset delivery and newsletter delivery therefore cannot be treated as operational.
- ClamAV is not configured in the Vercel runtime. The backend correctly fails closed: documents remain unavailable until malware scanning is completed.
- The Celery worker/beat, Redis broker and Meilisearch are not deployed as persistent production services. Their code exists in the repository but scheduled collection, reminders, scanning and search indexing are not running in production.
- AI execution remains disabled; TinyFish is not configured. Payments and checkout remain disabled. No AI-discovered opportunity is automatically published.
- Supabase project encryption at rest and private-bucket access controls do not replace application-level owner checks, malware scanning, retention policies or backup/recovery testing.

A deployment marked READY proves that Vercel built and deployed the selected source revision. It does not prove that every external integration or workflow is operational. Do not announce RAHGO as fully production-ready until the remaining checks above have passed.

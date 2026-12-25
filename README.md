# RAHGO

**One Search. A World of Opportunities.**

RAHGO is a global opportunity discovery and career-management platform. This repository contains a Next.js web client, FastAPI backend, React Native/Expo mobile client, PostgreSQL models and migrations, background workers, source connectors, and automated checks.

## Repository areas

- app/, components/, config/: Next.js public website, account forms, opportunity feeds, user dashboard, administrator console and shared catalogues.
- backend/app/: FastAPI APIs, SQLAlchemy models, authentication, user and organization services, admin RBAC/MFA, search, source connectors, private document storage and Celery tasks.
- backend/migrations/: Alembic database migration history.
- mobile/: React Native + Expo Android/iOS client, secure token storage, push-token registration, calendar integration and SQLite offline saved-list cache.
- docs/: master roadmap, integration notes and implementation audits.
- .github/workflows/rahgo-ci.yml: backend tests, Next.js build and Expo Android/iOS export checks.

## Implemented in source code

- Public APIs for opportunities, countries, universities, study programmes and filtered search.
- User registration, email verification, resend verification, login/logout, password recovery and session handling. Passwords use Argon2id; session and one-time tokens are stored hashed.
- User profile, saved opportunities, application tracker, reminders, search alerts, notifications and dashboard overview.
- Organization registration, organization-scoped access and opportunity submission into a pending-review state.
- Separate administrator login, TOTP MFA, role/permission checks, source management, opportunity evidence review, publication/rejection, organization review, user status management and audit logging.
- Publication gates requiring an authorized administrator and approved source/evidence before a new opportunity can become public.
- RSS/public API source connectors, a server-side TinyFish adapter prototype and Meilisearch integration.
- Celery worker/scheduler tasks for approved-source collection, deadline expiry, search-index outbox processing and private-document malware scanning.
- Private S3-compatible document APIs with owner checks, short-lived upload/download URLs, encryption checks and ClamAV scan gating.
- Expo mobile flows for account access, discovery, saved opportunities, applications, documents, notifications, calendar reminders, push-token registration and offline saved-item cache.

These are code capabilities, not proof that every external service is connected or running in production.

## Local development

Requirements: Node.js 22+, Python 3.12+, Docker Compose and npm.

### Web

Run npm install, then npm run dev. Open http://localhost:3000.

The web client reads NEXT_PUBLIC_RAHGO_API_URL. Set it to the HTTPS URL of the running FastAPI service in the local .env.local file. Without it, API-backed account, dashboard and listing operations deliberately report that the API is not connected.

### Backend and dependencies

1. Copy backend/.env.example to backend/.env.
2. Replace every placeholder with distinct, strong local secrets. Configure SMTP and required storage settings before testing those features.
3. Start the stack from the repository root with: docker compose --profile security --env-file backend/.env up --build
4. Check http://localhost:8000/api/v1/health and http://localhost:8000/docs.
5. API startup applies Alembic migrations and seeds country/language/source reference rows only. It does not insert fictitious scholarships, jobs, universities or deadlines.
6. Bootstrap the first Super Admin once using the documented one-time bootstrap process in backend/README.md, then enroll MFA and remove bootstrap-only secrets.
7. Stop with docker compose down. Persistent volumes remain. Use docker compose down -v only when intentionally deleting local database, queue, index and object-storage data.

The Docker stack is a local deployment path. It does not deploy backend or worker services to the public website automatically.

### Mobile

See mobile/README.md. Set EXPO_PUBLIC_RAHGO_API_URL to the deployed HTTPS FastAPI URL and configure an EAS project ID and native push credentials before testing push delivery.

## CI

GitHub Actions runs Python compile and backend pytest, the Next.js production build, Expo configuration validation and Android/iOS bundle exports.

A successful CI run checks the source tree. It does not provision production infrastructure or replace real-device, email-delivery, security, privacy and accessibility acceptance testing.

## Production status and required connections

Checked 24 December 2026:

- GitHub repository: private, branch `main`.
- Backend: Vercel Hobby deployment is READY and the live health endpoint has confirmed database connectivity and a complete schema. The latest production deployment still uses the current `main` commit; repair-branch changes are not in production.
- Database: Supabase Free project `rahgo` in Mumbai is active. It contains 17 catalogue records: 9 approved and verified for public discovery, and 8 pending review/unverified.
- Frontend: the production and preview environments have a FastAPI base URL configured. The production frontend has not been re-verified as part of the current backend repair.
- Accounts: the database currently has 0 registered users and 0 administrator accounts. The one-time Super Admin bootstrap has not been completed.
- Private documents: the private Supabase bucket and server-side S3 credentials are configured. A code repair is in progress for Supabase S3 compatibility; production upload/readback is not yet verified. Malware scanning is not configured, so documents must remain unavailable until ClamAV is operational.
- Email: SMTP is not configured, so real registration verification, password-reset and newsletter delivery are not yet operational.
- Background services: Redis, Celery worker/beat and Meilisearch are not running as persistent production services. Scheduled collection, reminders, document scanning and search indexing are therefore not operational.
- AI execution and TinyFish remain disabled/not configured to preserve the free-only budget and human approval requirement. Payments remain disabled.

A successful build or READY deployment is not proof that the complete platform is connected. Do not publish RAHGO as fully production-ready until the missing integrations and real end-to-end checks are completed.

## Product rules

- Public opportunity discovery and official application links remain free.
- AI-discovered listings remain private until an authorized administrator approves them.
- Original provider sources and field-level verification evidence must be retained.
- Never invent deadlines, funding, eligibility, provider endorsements or public opportunity records.
- User documents and personal information must remain private.
- Payment must not influence verification or organic relevance.
- Public pages must not expose internal schemas, private API routes, administrator records, AI logs or user documents.

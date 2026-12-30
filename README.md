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

For Vercel production, the browser API base is the website origin and Next.js rewrites `/api/v1/*` to the server-only `RAHGO_API_UPSTREAM_URL`. Keep the upstream URL out of `NEXT_PUBLIC_*` variables. This keeps browser session cookies same-site (`SameSite=Lax`) while the API remains separately hosted. Preview branches must use their matching isolated API and staging database.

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

Last direct production check: 30 December 2026. This section distinguishes application code from services that are actually running.

- **Core API:** production PostgreSQL connectivity, application schema and administrator security were healthy in the last live check. The public health endpoint is being reduced to a non-sensitive `healthy` / `degraded` status.
- **Email:** SMTP configuration is present and the API reported email delivery configured. Registration, OTP verification and password-reset delivery still require an end-to-end inbox test before being described as fully verified.
- **Private document storage:** the private Supabase S3-compatible bucket is configured. Uploads remain disabled because a reachable ClamAV scanner and background processing are not available. Do not enable uploads by changing a flag alone.
- **Background processing:** no production Redis broker, Celery worker or scheduler is running. Scheduled collection, reminders and malware scanning are therefore not operational.
- **Search:** the public catalogue can use PostgreSQL-backed search. Meilisearch is optional and is not currently configured; do not treat its absence as a catalogue outage.
- **AI discovery:** OpenAI execution and TinyFish remain disabled/not configured to preserve the free-only budget. Source collection is not a continuously running production agent. AI suggestions must remain private until an authorized administrator reviews and approves them.
- **Payments:** checkout and payment processing remain disabled.
- **Staging:** the current repair branch has a separate preview deployment, but its staging database connection/schema has not been provisioned and verified. Never point preview at the production database.
- **Release state:** changes on `fix/student-workspace-audit-alignment` are not production releases until the pull request is reviewed, CI passes, staging checks pass and the production deployment is verified.

A Vercel deployment marked READY proves only that the selected source built and deployed. It does not prove email delivery, document scanning, background processing, AI collection, payment processing or full end-to-end behavior.
 
## Product rules

- Public opportunity discovery and official application links remain free.
- AI-discovered listings remain private until an authorized administrator approves them.
- Original provider sources and field-level verification evidence must be retained.
- Never invent deadlines, funding, eligibility, provider endorsements or public opportunity records.
- User documents and personal information must remain private.
- Payment must not influence verification or organic relevance.
- Public pages must not expose internal schemas, private API routes, administrator records, AI logs or user documents.

# RAHGO implementation status

Last repository audit: 23 December 2026. Target inspected: private GitHub repository `syedshahriyarahmad/RAHGO`, branch `backend-hardening`. This branch is in draft PR #1 and is not merged into `main`.

This file supersedes the stale status claims in the previous 21 December audit. It distinguishes source code from configured and operational services.

## Repository and CI

- Repository is private; default branch is `main`.
- Frontend: Next.js 15.5.31, React 19.1.10, TypeScript 5.9.2.
- Backend: FastAPI, SQLAlchemy, Alembic and PostgreSQL/psycopg.
- Mobile: React Native/Expo project exists under `mobile/`; this is source/build validation, not proof of app-store release.
- GitHub Actions workflow `.github/workflows/rahgo-ci.yml` has backend tests, Next.js build, and Android/iOS Expo export jobs.
- Latest code-validation run before the documentation-only commits: GitHub Actions run 51326945692 on code head `7b2a125b7aa399c51e49cbd1e96c7c43d3b78fdb`; backend tests, Next.js build and Android/iOS Expo exports all completed successfully. The later commits in this documentation update change only `docs/`; no application code changed after that successful run. CI does not verify live database, SMTP, storage or deployed runtime.
- Draft PR: https://github.com/syedshahriyarahmad/RAHGO/pull/1
- No deployment was performed as part of this audit.

## Implemented in repository code (not automatically operational)

| Area | Code evidence | Actual scope / limitation |
|---|---|---|
| Public website | `app/page.tsx`, `app/[...slug]/page.tsx`, shared components | Homepage and route templates exist. Each route still needs real-data and browser acceptance tests. |
| Public catalog UI | `components/catalog-home-feed.tsx`, `components/opportunity-feed.tsx` | Reads the restricted Supabase catalog view and/or API. Public results depend on approved source permissions and data. |
| Search API | `backend/app/api.py` | Public opportunity, university, programme, country and search endpoints exist. PostgreSQL remains the source of truth; Meilisearch is optional. |
| User authentication API | `backend/app/auth_api.py`, `backend/app/services/auth.py` | Registration, email verification, login/logout, mobile login, forgot/reset password and HttpOnly browser sessions are implemented in code. SMTP and database are not configured for end-to-end use. |
| User workspace API | `backend/app/user_api.py` | Profile, saved opportunities, applications, status updates, reminders, alerts and dashboard overview routes exist. |
| Student dashboard UI | `components/user-dashboard.tsx` | API-connected client code exists; requires live backend/auth integration and ownership tests. |
| Private document API | `backend/app/document_api.py`, `backend/app/storage.py` | Presigned upload/download, ownership checks, file type/size checks and scan-gated downloads exist. S3-compatible storage and ClamAV are not configured; keep uploads unavailable. |
| Admin authentication | `backend/app/admin_auth_api.py` | One-time first-admin bootstrap, separate login/session, MFA enrollment/confirmation and permission checks exist in code. Bootstrap token is not configured; real DB/runtime tests remain. |
| Admin operations | `backend/app/admin_api.py`, `backend/app/services/publishing.py` | Draft CRUD, source management, evidence review, publish/reject/archive, user/organization review, audit logs and AI task controls exist in code. Must be tested against a migrated database and actual admin roles. |
| Publishing gate | `backend/app/services/publishing.py` | Requires active MFA admin, publish permission, approved source/permission and evidence for required/populated fields. |
| Organization API | `backend/app/organization_api.py` | Organization registration, membership listing and private listing submission exist. Full team management and organization self-service lifecycle remain incomplete. |
| Reports/notifications/compare | `backend/app/engagement_api.py` | Opportunity compare/similar, user reports and notifications/read-state routes exist. |
| CMS/platform | `backend/app/platform_api.py` | Published pages, language/translation APIs, ads, plan display, newsletter and support APIs plus admin management routes exist. |
| Background jobs | `backend/app/worker.py` | Celery task code exists for approved RSS discovery, expiry, search indexing, document scanning, newsletter and reminders. Redis/broker and worker process are not configured. |
| Search integration | `backend/app/integrations/search_index.py` | Meilisearch adapter exists and indexes published records only. No live Meilisearch service configured. |
| Source connectors | `backend/app/integrations/source_connectors.py` | Approved RSS/public-source connector exists; only sources with approval and permission are eligible. No production schedule/broker configured. |
| Mobile | `mobile/App.tsx`, `mobile/src/` | Expo app source and Android/iOS export checks exist. Native credentials, device QA, store metadata and release are not complete. |

## Backend schema

- A manually triggered GitHub Actions workflow, `.github/workflows/backend-db-migrate.yml`, has now been added. It requires the exact confirmation phrase `MIGRATE RAHGO SCHEMA`, reads only the repository Actions secret `RAHGO_DATABASE_URL`, runs `alembic upgrade head`, and verifies all 59 mapped tables plus the Alembic revision. It does not deploy the website or API.
- `backend/scripts/verify_schema.py` checks the schema without printing credentials.

- SQLAlchemy model source: `backend/app/models.py`.
- The model currently defines 59 mapped application tables (including users, profiles, sessions, admin roles/permissions, organizations, opportunities, sources, verification evidence, applications, documents, notifications, payments, CMS, translations, audit and background-job records).
- Alembic revisions `0001_initial_schema` and `0002_additive_schema` exist.
- The initial migration is intentionally non-reversible because dropping all tables would destroy user data.
- The health endpoint now checks PostgreSQL connectivity, expected table presence and administrator security-secret readiness.
- **Not yet verified:** backend tables are not confirmed installed in the Supabase database; migration revision, columns, foreign keys, indexes and constraints still require a controlled migration and schema audit.
- The separate `catalog_*` tables are not a replacement for the 56 backend application tables.

## Current external service state (last checked 23 December 2026)

| Service | State | Consequence |
|---|---|---|
| Supabase project | Active, Free plan | PostgreSQL project exists; backend SQLAlchemy connection still needs `DATABASE_URL`. |
| Public catalog | 17 records total; 14 pending review; 3 marked approved+verified | These are not automatically public. |
| Approved + permitted sources | 0 | No current source qualifies for automated collection/public publication under the source permission gate. |
| Backend Vercel project | Exists | Production database-backed runtime has not passed verification. |
| `DATABASE_URL` | Missing from backend Vercel environment at latest key-name audit | Backend cannot connect to Supabase through SQLAlchemy. Add the connection URI as a server-only encrypted variable. |
| GitHub Actions `RAHGO_DATABASE_URL` | Not yet confirmed/configured | The new manual migration workflow cannot run until this repository secret is added. |
| Admin security secrets | JWT/rate-limit/TOTP secret names were previously configured | Values were not read; validate format and runtime readiness only. |
| `RAHGO_ADMIN_BOOTSTRAP_TOKEN` | Missing | First Super Admin cannot yet be securely provisioned. |
| SMTP | Not configured | Do not claim verification/reset/newsletter email delivery works. |
| Redis/Celery | Not configured | Worker code exists but scheduled/background jobs are not operational. |
| Meilisearch | Not configured | Use PostgreSQL search; do not report Meilisearch as active. |
| S3-compatible private storage | Not configured | Document uploads/downloads must remain unavailable. |
| ClamAV | Not configured | Do not allow documents to become downloadable without a clean scan. |
| AI execution | Disabled | Keep discovery manual/paused; no paid AI usage. |
| Payment checkout | Disabled/unconfigured | Informational pricing page is now in the branch; no billing, gateway, payment verification or entitlement activation. |
| Production deployment | On hold | Do not deploy until the owner explicitly approves. Vercel automatically attempted PR preview deployments, but both were rejected by the daily deployment quota; no production deployment was authorized. |

## Current catalog visibility facts

Fresh Supabase query on 23 December 2026 returned:
- 17 rows in `catalog_opportunities`.
- 14 with `publication_status = pending_review`.
- 3 with `publication_status = approved` and `verification_status = verified`.
- 0 sources with both `approval_status = approved` and `permission_status = allowed`.

The source-approval RLS rule means the three opportunity records are not sufficient by themselves to authorize public display. Keep the public feed empty until the linked source has approved collection permission and the records pass the complete publication checks.

## Exact owner-side configuration still required

1. In Supabase Dashboard → Project Settings → Database → Connection string, choose a PostgreSQL connection URI suitable for server use (prefer the Session Pooler URI where IPv4 connectivity is needed) and keep its password private.
2. Add that URI as GitHub repository secret `RAHGO_DATABASE_URL` in Settings → Secrets and variables → Actions. Do not place it in a committed file or chat.
3. Add the same URI to the backend Vercel project as encrypted server-only `DATABASE_URL` for Production, Preview and Development. It must not be named `NEXT_PUBLIC_*`.
4. After the secret is added, manually run Actions → “RAHGO database schema migration” on branch `backend-hardening` and enter exactly `MIGRATE RAHGO SCHEMA`. This applies the two forward-only Alembic revisions and verifies all 59 tables. Review the workflow result before proceeding.

The migration workflow is deliberately manual. It has not been run because the database credential is not available in GitHub Actions yet. No database schema migration has been attempted through raw SQL.

## Highest-priority blockers

1. Add `RAHGO_DATABASE_URL` to GitHub Actions and run the manually gated Alembic migration workflow; add server-only `DATABASE_URL` to backend Vercel.
2. Verify all 59 application tables, Alembic revision, columns, foreign keys, indexes and constraints.
3. Provision the first Super Admin with a one-time random bootstrap token in provider settings; remove it after successful bootstrap and confirm MFA.
4. Configure and test SMTP before enabling registration, verification, reset or newsletter delivery.
5. Configure private storage and ClamAV before enabling document upload.
6. Configure a free, reachable Redis-compatible broker only if it remains within the $0 budget; otherwise keep workers paused.
7. Keep Meilisearch optional; implement PostgreSQL full-text search as the first search path.
8. Review source terms/permissions and opportunity evidence before approving any source or public record.
9. Complete authorization, privacy, accessibility, dependency, backup/restore and runtime tests.
10. Obtain explicit owner approval before any production deployment.

## Next implementation order

Follow `docs/REVIEWED_ROADMAP_AND_GAP_REGISTER.md` for the revised acceptance criteria. Immediate work remains backend/database readiness, secure Super Admin bootstrap and the manual source/evidence/publishing workflow. Do not start payments, unattended AI, or production mobile release before the core web workflows pass.

## Deployment restriction

The owner explicitly instructed that the website must not be deployed live yet. Previous Vercel Hobby deployment limit was exceeded. This project remains on hold even after that limit resets until the owner gives a separate, explicit deployment approval.


- Supabase view access was audited and corrected: `anon` and `authenticated` retain SELECT only on the four `catalog_public_*` / `catalog_website_*` views; INSERT/UPDATE/DELETE/TRUNCATE/REFERENCES/TRIGGER grants were revoked and rechecked. Base catalog tables remain governed by their existing RLS policies.


## Payment roadmap and current UI state

- `app/pricing/page.tsx` adds a public-facing informational pricing page with the supplied student membership, one-time career service and organization plan proposals.
- `components/site-shell.tsx` links to Pricing from the primary navigation and footer.
- The page explicitly labels non-free prices as proposed and checkout as disabled. It does not collect payment details, create orders, or activate subscriptions.
- The detailed security, data model, provider-selection, webhook, refund, finance-admin and acceptance requirements are in `docs/PAYMENT_SYSTEM_ROADMAP.md`.
- Existing manual transfer details at `/payment-methods` remain separate from a gateway. They do not verify a transfer or activate an entitlement.
- No payment provider has been selected or merchant eligibility checked. Do not accept payments until provider eligibility, server-side verification, refund rules, tax terms and reconciliation have been tested.
- The pricing page was added after the previously recorded successful CI run; its build has **not yet been verified**. Do not claim the new page passes CI until a fresh run completes.

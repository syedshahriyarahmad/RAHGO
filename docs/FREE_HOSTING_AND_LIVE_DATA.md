# RAHGO — Free Hosting and Live Data Plan

**Budget rule:** $0/month. No paid plan, card-required service, automatic upgrade, paid API, paid AI credit, or usage overage may be activated without the owner's separate approval.

## 1. Hosting layout

| Component | Selected target | Free allowance / constraint | Current state |
|---|---|---|---|
| Public Next.js website | Vercel Hobby | Free tier; quotas apply | Existing project and domain are live |
| FastAPI API | Separate Vercel Hobby project, repository root `backend` | Python runtime supports FastAPI; function quotas and execution limits apply | Planned, not deployed |
| PostgreSQL | Neon Free | 1 GB per project, 100 CU-hours/month, 5 GB public transfer/month; compute suspends at quota | Not provisioned |
| Private documents | Cloudflare R2 Standard | 10 GB-month, 1M Class A and 10M Class B operations/month; no egress fee | Not provisioned |
| Search | PostgreSQL full-text search | No separate search host | Not implemented as the production search backend |
| Scheduled refresh | GitHub Actions schedule or protected Vercel Cron | Must remain bounded and within free quotas | Not configured |
| Email | No provider selected | Sender/domain and tested SMTP/API credentials required | Not connected |
| AI discovery | Off by default | No paid AI credits; TinyFish key is absent | Not enabled |

Provider references (checked 22 December 2026):
- Vercel Hobby: https://vercel.com/docs/plans/hobby
- Vercel FastAPI runtime: https://vercel.com/docs/frameworks/backend/fastapi
- Neon Free plan: https://neon.com/docs/introduction/plans
- Cloudflare R2 pricing: https://developers.cloudflare.com/r2/pricing/

## 2. Why this architecture

Vercel documents that FastAPI can run as a Python Function. Keep the Next.js site and API as separate Vercel projects so the existing frontend project does not get reconfigured into a Python-only framework project. Import the same private GitHub repository into the API project and set its Root Directory to `backend`. The API's existing entry module is `app/main.py`, which exports `app`.

Neon is preferred over Supabase for the first database because the current Neon Free plan does not pause merely due to inactivity. It still has strict monthly compute, storage and egress quotas and is not a high-availability production database.

Cloudflare R2 is a suitable S3-compatible private object store for small document volumes while usage stays within its free allowance. R2 is not a database and must not be configured as public storage.

## 3. Required deployment work

1. Create a Neon Free project without selecting a paid plan; obtain its PostgreSQL connection string.
2. Create a separate Vercel project named `rahgo-api`, import `syedshahriyarahmad/RAHGO`, set Root Directory to `backend`, and keep the Hobby plan.
3. Configure backend environment variables only in the API project's server-side environment settings. Never put database URLs, JWT secrets, SMTP credentials, or R2 secrets in `NEXT_PUBLIC_*`.
4. Run Alembic migrations once against the Neon database and verify `/api/v1/health`.
5. Set the frontend's `NEXT_PUBLIC_RAHGO_API_URL` to the API's HTTPS origin and deploy the frontend.
6. Create a private R2 bucket, configure server-side encryption and least-privilege credentials, then test signed upload/download links and access denial for other users.
7. Keep registration disabled until SMTP delivery, email verification, cookie security, password reset and abuse limits pass end-to-end tests.
8. Keep scheduled ingestion disabled until each source is reviewed and explicitly approved in the admin source registry.

## 4. Live opportunity source policy

Allowed:
- Official RSS feeds and documented public APIs.
- Public source pages only where the provider's terms allow the planned automated access.
- Official provider links retained on every opportunity.
- Rate-limited collection with source-specific schedules and a kill switch.

Not allowed:
- Bypassing login, CAPTCHA, paywalls, robots/access controls, or rate limits.
- Treating a search-engine result or third-party directory as the original provider.
- Guessing missing deadlines, eligibility, salary, funding, nationality or fees.
- Auto-publishing AI discoveries.

Every imported record must include the original URL, provider/source ID, retrieval timestamp, source evidence, field-level confidence/verification and review status. New records stay private in the pending-review queue until an authorized administrator verifies and publishes them. If a site has no permitted feed/API or disallows automated access, do not ingest it.

## 5. Features deferred to protect the $0 budget

- Always-running Redis/Celery workers and Meilisearch.
- Paid AI APIs and TinyFish Agent runs.
- Paid SMTP, SMS, WhatsApp, premium domain, premium Vercel features or paid database plans.
- Payments and subscriptions (not required for free public discovery).
- Production user document uploads until private R2, encryption, malware scanning, retention and restore controls are verified.
- Mobile push notifications until native provider credentials and app-store costs are understood.

## 6. Operational safeguards

- Monitor each free-tier quota and stop jobs before the provider's limit.
- Disable automatic upgrades, auto-reload and billing overages wherever the provider offers those controls.
- Export the database regularly; free plans may not include automatic backups.
- Do not store identity documents until storage security and incident recovery have been tested.
- A free tier is not an uptime, durability, backup or support guarantee.
- If any provider requires a payment card or paid commitment for the selected resource, stop and choose another free option rather than proceeding.

## 7. Current truth

The Vercel frontend is deployed. The API project, Neon database, R2 bucket, SMTP provider and live data ingestion are **not connected yet**. The Render database attempt failed because payment information was required, so Render is excluded. This document is a deployment plan, not evidence of a completed production integration.

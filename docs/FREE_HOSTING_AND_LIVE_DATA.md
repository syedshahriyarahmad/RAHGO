# RAHGO — Free Hosting and Live Data Plan

**Budget rule:** $0/month. Do not enable paid plans, payment-card-required resources, automatic upgrades, paid APIs, paid AI credits or usage overages without the owner's separate approval.

## 1. Current hosting layout

| Component | Current provider / target | Current state |
|---|---|---|
| Public Next.js website | Vercel Hobby project `rahgo` | Project and domain exist. The last observed production deployment failed on an older commit because a component was missing. A later commit added that component and the homepage live-feed sections; the new deployment must be verified. |
| FastAPI backend | Vercel Hobby project `rahgo-api`, root directory `backend` | Latest observed production deployment reached READY. Database-backed health is not yet confirmed. |
| PostgreSQL and public catalog | Supabase Free project `rahgo`, Mumbai (`ap-south-1`) | Project is ACTIVE_HEALTHY. Catalog schema and restricted public views exist. Three approved-and-verified public opportunity records were present at the last check. |
| Public catalog frontend access | Supabase REST Data API using the publishable key | Frontend environment variables are configured. RLS/grants and the public discovery view restrict the public feed to approved and verified records. |
| Backend PostgreSQL connection | Supabase Session Pooler URI in Vercel backend `DATABASE_URL` | Not configured. The backend cannot yet access the database using its SQLAlchemy connection. |
| Private documents | No provider connected | Not provisioned. Do not accept identity documents until private storage, encryption, malware scanning and recovery are tested. |
| Search | PostgreSQL full-text search | Not confirmed as production-ready. No separate always-on search service is provisioned. |
| Scheduled refresh | GitHub Actions or protected Vercel Cron | Not configured for production ingestion. |
| Email | No provider connected | Registration and password recovery must remain disabled until delivery and abuse controls pass end-to-end tests. |
| AI discovery | Disabled | No paid AI usage or TinyFish execution. Human review remains mandatory. |

## 2. Current connection design

The Next.js website and FastAPI API are separate Vercel projects. The frontend uses `NEXT_PUBLIC_RAHGO_API_URL` for API-backed account and workspace features. It also uses the Supabase project URL and publishable key for the limited public catalog feed.

The homepage requests scholarships and internships from the API. If the API cannot serve the feed, the public feed component can query the restricted Supabase `catalog_public_discovery` view directly. This fallback is read-only and must return only approved, verified records. It does not replace the backend PostgreSQL connection.

The FastAPI backend uses SQLAlchemy and Alembic. It still requires a server-side PostgreSQL `DATABASE_URL` and a separate strong admin JWT secret. Never place either secret in a `NEXT_PUBLIC_*` variable or commit it to GitHub.

## 3. Remaining deployment work

1. Add the Supabase Session Pooler connection URI as an encrypted `DATABASE_URL` environment variable in Vercel project `rahgo-api` for the required environments. Do not share the URI or password in chat.
2. Add a strong, unique `RAHGO_ADMIN_JWT_SECRET` as an encrypted backend environment variable. Do not hardcode admin credentials.
3. Redeploy the backend after the server-side variables are configured.
4. Run the reviewed Alembic migrations against Supabase, then test `/api/v1/health` and database-backed API routes. Do not treat a READY deployment as a successful database test.
5. Verify the new frontend production deployment builds successfully and that homepage scholarship/internship feeds return only approved and verified rows.
6. Keep account registration, email verification, password recovery, private documents and admin publishing disabled until their dependencies and security controls pass end-to-end tests.
7. Provision private document storage only after confirming it remains within the $0 allowance and testing private signed URLs, owner checks, encryption, malware scanning and recovery.
8. Enable source collection only for approved feeds/APIs with documented access permission, bounded schedules, rate limits, logs and a kill switch.

## 4. Live opportunity source policy

Allowed:
- Official RSS feeds and documented public APIs.
- Public source pages only where the provider's terms allow the planned automated access.
- Official provider links retained on every opportunity.
- Rate-limited collection with source-specific schedules and a kill switch.

Not allowed:
- Bypassing login, CAPTCHA, paywalls, robots/access controls or rate limits.
- Treating a search-engine result or third-party directory as the original provider.
- Guessing missing deadlines, eligibility, salary, funding, nationality or fees.
- Auto-publishing AI discoveries.

Every imported record must include the original URL, provider/source ID, retrieval timestamp, source evidence, field-level confidence/verification and review status. New records stay private in the pending-review queue until an authorized administrator verifies and publishes them. If a site has no permitted feed/API or disallows automated access, do not ingest it.

## 5. Features deferred to protect the $0 budget

- Always-running Redis/Celery workers and a separately hosted Meilisearch service.
- Paid AI APIs, paid agent runs or metered scraping credits.
- Paid SMTP, SMS, WhatsApp, premium domains or paid hosting/database plans.
- Payments and subscriptions; free public discovery does not require them.
- Production user document uploads until private storage, encryption, malware scanning, retention and restore controls are verified.
- Mobile push notifications until native provider credentials and app-store costs are understood.

## 6. Operational safeguards

- Monitor each free-tier quota and stop jobs before the provider's limit.
- Disable automatic upgrades, auto-reload and billing overages wherever the provider offers those controls.
- Export the database regularly; free plans may not include automatic backups.
- Do not store identity documents until storage security and incident recovery have been tested.
- A free tier is not an uptime, durability, backup or support guarantee.
- If a provider requires a payment card or paid commitment for the selected resource, stop and choose another free option rather than proceeding.

## 7. Current truth

The Supabase database project is active, and the limited public catalog connection is configured in the frontend. The database contains three approved and verified public opportunity records at the last verified check. The homepage code has been updated to display scholarship and internship feeds from that catalog.

The FastAPI Vercel deployment is marked READY, but its server-side `DATABASE_URL` and admin JWT secret are missing. Therefore user accounts, admin operations, organization workflows, private documents and other database-backed backend features are not yet confirmed connected. The latest observed frontend production deployment failed on an older commit; a newer commit has added the missing component and live homepage feeds, but its production build still needs verification.

This file records the observed deployment state, not a claim that the full platform is production-complete.

# RAHGO implementation status

Last audited: 21 December 2026. Source of truth: private GitHub repository `syedshahriyarahmad/RAHGO`, branch `main`, plus the supplied 14-page roadmap.

This file prevents duplicate work. Existing implementation is retained and reused; only gaps or mismatches are changed.

## Current repository

- Next.js 15.5.31, React 19.1.10, React DOM 19.1.10, TypeScript 5.9.2.
- Public homepage, route shell, global CSS, app metadata and Next.js configuration.
- Vercel project: `rahgo`, production domain: https://rahgo.vercel.app.
- The repository contains Next.js frontend, FastAPI backend, PostgreSQL models/migrations, Expo mobile source and CI. Production service connections remain incomplete.
- GitHub repository is private. The Vercel project is not linked to this GitHub repository; deployments currently require an explicit deployment operation. A read-only Vercel environment-variable inventory returned no configured variables, so no database, email, search, storage or payment service is connected.

## Phase-by-phase audit

| Phase | Status | Evidence / remaining work |
|---|---|---|
| 1. Requirements and journeys | Confirmed | Roadmap decisions, public/user/admin/organization/payment flows are recorded in this document. |
| 2. UI/UX and responsive design | Partial | Shared header/footer, homepage flow, responsive CSS tokens, public route templates and reduced-motion support are present. A full design review across devices and all route types is still required. |
| 3. Repository, hosting and CI/CD | Partial | GitHub repository and Vercel production deployment exist. GitHub auto-deploy integration is not connected; CI workflow and deployment automation remain. |
| 4. Database and backend foundation | Partial foundation | FastAPI health endpoint and TinyFish adapter prototype are in the repository. PostgreSQL schema, migrations, DB connection and production backend deployment are missing. |
| 5. Authentication and authorization | Not started | Login/register routes are previews only; no email verification, secure sessions, MFA, RBAC or Super Admin bootstrap. |
| 6. Public content and opportunity pages | Partial | Public homepage/category/country/field/detail routes exist as frontend templates. No live approved opportunity records, CMS or source-backed detail records. |
| 7. Admin operations | Not started | Admin route is informational only; no secure admin login, real records, CRUD or approval actions. |
| 8. Search and indexing | Partial | Search form/route exists as UI only. No PostgreSQL search queries or Meilisearch index. |
| 9. Source manager | Partial foundation | Candidate registry and TinyFish read-only source checks are present. No database-backed source CRUD, approval workflow, schedules or production collection jobs. |
| 10. AI discovery and quality checks | Partial foundation | Twelve agent roles, a read-only control-center preview and a fail-closed TinyFish adapter prototype are present. No production orchestration, extraction/verification pipeline, durable runs, duplicate checks or review queue. |
| 11. Monitoring and deadlines | Not started | No source monitoring, scheduled rechecks or expiration jobs. |
| 12. User workspace | Not started | Dashboard routes are previews. No authenticated saved items, tracker, reminders or private document storage. |
| 13. Organization portal | Partial | Organization route previews exist. No verification, team access, listing CRUD or submission workflow. |
| 14. Payments | Not started | No provider integration, checkout, signed webhooks, billing or refunds. |
| 15. Mobile app | Not started | No React Native/Expo app exists. The public mobile route is a planning page only. |
| 16. Multilingual and RTL | Partial | English is the active interface language; Urdu and Arabic are shown as future choices. No translation dictionaries or RTL implementation yet. |
| 17. Security/accessibility/performance audit | Partial | Basic focus treatment, semantic labels, reduced-motion support and security response headers exist. No full penetration, privacy, performance or accessibility audit. |
| 18. Closed beta | Not started | No beta cohort or feedback cycle. |
| 19. Public launch | Not ready | The public website is a preview, not the complete platform. Core acceptance test is not met. |
| 20. Growth | Not started | Wait for real usage data and a reliable production foundation. |

## Confirmed frontend changes in this revision

- Reused the existing homepage content but reordered it to follow the PDF's visitor journey.
- Expanded the homepage category links to the 18 category types in the roadmap.
- Changed each category card to open its own category route.
- Added responsive category-page filter controls for keywords, country, education level, funding, deadline and sort order. Selections persist in query parameters; filtering is not executed until a real search backend is connected.
- Deployed a preview build and smoke-tested homepage, category/search pages, account/admin/organization route previews, opportunity detail preview and the expected 404 route. Preview build compiled, passed TypeScript checks and generated static pages. The final category-filter revision was deployed to production.
- Added a universal-search form route with an honest empty state because search data is not connected.
- Added a consistent shared site header and footer with navigation, English-first language selector, account entry points and legal/help links.
- Reworked the global CSS around the PDF's navy/blue/teal palette, 12-column layout, modest cards and transitions, mobile layouts and reduced-motion preference.
- Added the public high-level platform flow without database tables, API route lists or private implementation details.
- Redirected prior public technical URLs for database/API/search architecture to the safe high-level overview.
- Added a branded 404 page, public-only robots rules, sitemap, metadata and baseline security response headers.
- Added visible, disabled sign-up fields (name, email, password, confirmation, optional country/language and terms consent) and login fields (email/password) so visitors can understand the intended account flow. They are explicitly disabled and no credentials are collected.
- Added this audit and the master phase sequence so future work can check status before editing.

## Explicitly not implemented

Do not describe any of these as live: user registration/login, email verification, MFA, database persistence, real opportunity search, approved opportunity records, admin controls, organization verification, AI agents, source connectors, payments, private document storage, mobile app, push notifications or translations.

## Current verification and deployment notes

- Production deployment for the category-filter revision: `dpl_3vJNFxBG8Ca32v1XRdMkBCXjXU81` (READY), serving `https://rahgo.vercel.app`.
- A duplicate alias card for the conferences/events route was removed; `/events` remains a valid route, but the category list displays the conferences category once.
- Production smoke tests returned HTTP 200 for `/`, `/jobs`, `/scholarships`, `/internships`, `/login`, `/admin`, `/organization/register` and `/opportunity/example-opportunity`; an unknown route returned HTTP 404. Category filter forms were present on jobs, scholarships and internships.
- Updated React and React DOM from 19.1.0 to 19.1.10 to address the published React Server Components advisory affecting the 19.1.0 line. The Next.js version remains at patched 15.5.31.
- A prior Vercel install reported 2 dependency vulnerabilities (1 moderate, 1 high). A fresh dependency audit is still required after this upgrade; do not assume the count is zero until the new build/audit reports it.
- The GitHub/Vercel automatic repository connection remains incomplete; deployments are performed from explicitly supplied source files.
- Security review of the current frontend found no implemented authentication or private API to penetration-test yet. Baseline headers are present, but CSP, HSTS/custom-domain TLS review, rate limiting, CSRF protection, server-side authorization, dependency audit, privacy/data retention review and accessibility testing remain launch requirements.

## Next correct development phase

Phase 2 design acceptance and Phase 3 deployment/CI foundation should be completed before Phase 4 backend/database work. The Vercel GitHub link is a known deployment blocker for automatic push deployments. Do not begin AI automation or real payment processing until the core manual approval and first-release acceptance journey works.


## 21 December 2026 — homepage UX refresh

- Replaced the crowded homepage composition with a shorter visitor journey: universal search → opportunity categories → country/field/deadline discovery → important listing facts → how it works → account workspace → organization portal.
- Rewrote the headline as “Your next opportunity starts here.” and supporting copy in plain, direct language.
- Added a custom generated 3D global-opportunities illustration, embedded as an optimized WebP data asset in `components/hero-artwork.tsx`. It visually connects the globe, education, careers, research, community and achievement.
- Reworked the shared brand symbol into a globe mark and updated the tagline to “One Search · Global Opportunities”.
- Added restrained motion, 3D hover depth, ambient animated light, floating labels and a more structured footer. CSS honours `prefers-reduced-motion`.
- Added clearer discovery entry points for countries, fields and deadline periods. Period links currently navigate with query parameters only; they do not return real date-filtered results until the search backend is implemented.
- Added an account workspace preview on the homepage explaining saved opportunities, alerts, application tracking and private documents. The account preview explicitly says it is not connected.
- Added a date-transparency explanation showing the required opening date, exact deadline/time zone and last-checked/update history fields. No sample deadlines or invented opportunity records were added.
- The public opportunity feed remains empty by design until PostgreSQL records and administrator publication are connected. No fictitious scholarships, jobs, salaries, deadlines or verification badges are displayed.

## Remaining blockers after the homepage refresh

- The new homepage is a frontend update only. It does not change the backend/authentication status in the phase audit above.
- The account register/login buttons still lead to explicitly disabled form previews. Do not enter a real password.
- Period/category search is still presentation/navigation UI, not live database search.
- The new production deployment must pass build and route smoke tests before this refresh is accepted.

- Homepage refresh production deployment: `dpl_82We6sWXBkebK6RcVCdGkByEErqd`, READY, alias `https://rahgo.vercel.app`.
- The deployment compiled successfully, passed TypeScript validation and generated all static pages. Production smoke tests: `/`, `/explore`, `/scholarships`, `/jobs`, `/internships`, `/search?period=7-days`, `/register`, `/login`, `/admin`, and `/organization/register` returned HTTP 200; a deliberately unknown route returned HTTP 404.
- The same production install still reported 2 dependency vulnerabilities (1 moderate, 1 high). The current tool output did not provide package names or advisory IDs; a local package audit could not complete because dependency installation stalled. Do not claim these vulnerabilities are resolved or blindly run a force upgrade.


## 22 December 2026 — homepage aligned to Professional Homepage Design Roadmap

- Replaced the previous longer homepage with the requested ten-section sequence: compact header, hero/search, popular searches, six opportunity categories, latest opportunities, Why RAHGO, three-step How It Works, AI discovery visual, final CTA and compact footer.
- Hero headline now uses the requested brand line: “One Search. A World of Opportunities.” Supporting text is concise and the search control includes a keyword field, category selector and submit action.
- Popular search pills navigate to the search route with the selected query. The search interface is URL-wired but still does not query a live database.
- Homepage displays exactly six category cards; additional opportunity types remain linked through Explore.
- Latest opportunities uses an explicit empty state because no live published opportunity database is connected. No fake jobs, scholarships, providers, funding amounts or deadlines were inserted.
- “Why RAHGO” uses a separate abstract connected-world vector illustration and four concise benefits.
- “How it works” uses the requested Discover, Explore and Apply sequence.
- AI discovery uses a distinct CSS-rendered animated orb. Copy explicitly identifies AI-assisted discovery as a planned capability; it does not claim the agents are live.
- Final CTA uses an independent abstract glass object, not a repeated globe image. The footer and header are shorter and match the supplied design guide.
- Added intersection-observer fade-up reveals, subtle 3D movement, floating elements and responsive layouts. All new motion honours `prefers-reduced-motion`.
- The language selector currently offers English only; Urdu and Arabic remain visibly unavailable until translations are implemented.
- Registration/login and backend services remain outside this homepage-only revision. They are still previews; do not enter real credentials.
- The homepage search sends query/category parameters to `/search`, but live filtering is not connected yet.
- The deployment must be built and route-tested before the new homepage is marked production-ready.

- Professional homepage design revision deployment: `dpl_DbapydtqPcHyqrENuTqwQsB4ZMQi`, state READY, production alias `https://rahgo.vercel.app`. Vercel build compiled and completed deployment.
- Production smoke checks returned HTTP 200 for `/`, `/search?q=Remote%20Jobs&category=remote-jobs`, `/explore`, `/scholarships`, `/jobs`, `/internships`, `/fellowships`, `/grants`, `/remote-jobs`, `/how-it-works`, `/organizations`, `/register` and `/login`; an unknown route returned HTTP 404.
- Homepage checks confirmed the requested brand headline, all ten sections, exactly six category cards, the search keyword input and category selector, and the honest no-records state.
- The production install continues to report 2 dependency vulnerabilities (1 moderate, 1 high). Package/advisory identifiers still need a detailed npm audit; they are not marked fixed.


## 22 December 2026 — AI agent and TinyFish foundation

- Added `/admin/ai-agents` as a read-only control-center preview. It shows all 12 specialized agent roles, the mandatory review pipeline and current integration blockers. This page is not protected by production admin authentication; no run controls are enabled.
- Added `/admin/sources` as a read-only source-manager preview with six official-source candidates, last-check dates, methods, access notes and pending/paused statuses.
- Added `config/ai-agents.ts` and `config/source-candidates.ts` as frontend registry definitions; these are not yet database-backed.
- Added `backend/app/integrations/tinyfish.py`, a server-side read-only TinyFish Agent adapter prototype. It uses the official `/v1/automation/run-sse` endpoint, requires `TINYFISH_API_KEY`, accepts only a fixed server-side source ID, rejects arbitrary caller URLs, and marks the returned artifact `pending_human_review`. It has no publishing operation.
- Added a minimal FastAPI health endpoint at `/api/v1/health`, backend requirements, a secret-name-only `.env.example`, and mock-based adapter/health tests.
- Used the connected TinyFish workspace to perform a read-only public-access pilot of EURAXESS Jobs on 22 December 2026. Five sample detail URLs and displayed deadlines were returned. They were not imported into RAHGO or published.
- Checked public pages for European Commission scholarships, Chevening, UN Careers and UN Volunteers. DAAD is marked paused based on its own incident notice following the 17 December 2026 cyber incident.
- Important: the connected TinyFish workspace used for the pilot is not the same thing as a RAHGO-owned TinyFish API key. No `TINYFISH_API_KEY`, PostgreSQL URL or admin JWT secret has been added to the RAHGO deployment.
- The new admin pages are public read-only previews until admin authentication exists. They do not reveal secrets and do not expose run/publish controls.
- The Python backend is in the repository but is not deployed by the current Vercel Next.js project. Only the health foundation and adapter prototype are present; there is no production admin or agent execution API, PostgreSQL run persistence, worker queue, schedule, or emergency-stop API yet.
- Phase 9 (Source Manager) and Phase 10 (AI discovery) therefore move from “not started” to “partial foundation”; Phase 7 (Admin operations) remains “not started” for functional administration. Phase 11 monitoring remains “not started”.
- See `docs/AI_AGENT_GAP_AUDIT.md` and `docs/TINYFISH_INTEGRATION.md` for the remaining acceptance work.


- AI/source preview production deployment: `dpl_5dqAS2tTtZzi1GuyfsEKRdYTUF3c` (READY), serving `https://rahgo.vercel.app`.
- The Next.js build compiled and generated two new static routes: `/admin/ai-agents` and `/admin/sources`. Production smoke tests returned HTTP 200 for those two routes plus `/`, `/admin`, `/explore`, `/scholarships`, `/jobs`, `/organization/register` and `/login`; an unknown route returned HTTP 404.
- Rendered-page checks confirmed 12 agent cards, TinyFish integration information, the explicit human-review gate and the six candidate source records (including the paused DAAD source).
- The production install still reports 2 npm dependency vulnerabilities (1 moderate, 1 high). They remain unresolved.
- The current deployment includes the Next.js AI and Source Manager pages only. The Python FastAPI backend, TinyFish adapter, tests and environment template are committed to GitHub but are not deployed by the Vercel frontend project.


## 22 December 2026 — current source audit (supersedes earlier stale status claims)

The earlier phase table above describes an older repository snapshot. The following newer files are now present on main and must be considered before any further gap report:

- Backend: FastAPI public-data, user auth, user workspace, organization, administrator auth/RBAC, administrator management, document, and mobile-device APIs.
- Data: SQLAlchemy model registry, Alembic bootstrap migration, country/language/source reference seed script, and normalized opportunity/university/programme records.
- Security: Argon2id password hashing, hashed opaque sessions and one-time tokens, rate-limited auth flows, separate admin session/MFA/RBAC, ownership-scoped user data and document operations, publishing permission/evidence gates.
- Discovery: RSS/public API source connectors, TinyFish adapter, Meilisearch adapter, Celery tasks for approved-source collection, deadline expiry, indexing outbox and document malware scanning.
- Web: live API-aware account forms, opportunity feed/search, user dashboard, administrator login/workspace, comparison flow and public directory pages. They require the deployed API URL to function.
- Mobile: Expo application with secure token storage, public discovery, account flows, saved opportunities, application tracking, documents, notifications, calendar, push-token registration and local SQLite saved-item cache.
- CI: GitHub Actions workflow checks backend tests, Next.js build and Expo Android/iOS exports.

### Fresh CI findings and fixes

- CI on commit a1a30bb failed on a TypeScript union missing the Documents and Notifications dashboard tabs, and one backend mobile-auth fixture used a reserved .test email domain.
- Fixed the dashboard tab union in components/user-dashboard.tsx.
- Changed the test fixture to mobile@example.com.
- The next CI run exposed two additional issues: the web TypeScript build was compiling the native mobile/ folder, and the test used TestClient.delete(..., json=...), which is unsupported by the installed client.
- Fixed tsconfig.json to exclude mobile/ from the Next.js build; mobile remains checked by its separate Expo export job.
- Changed the DELETE test to use client.request(DELETE, ..., json=...).
- GitHub Actions run 176 on commit a0764a7 reports the backend test job successful (55 tests); frontend build and mobile export were still running at the time of this audit. Do not mark the full CI run green until all three jobs complete successfully.

### Code vs production service status

The repository contains substantial implementation code, but the live Vercel project was inspected on 22 December 2026 and currently has zero configured environment variables. The production website is therefore not connected to the FastAPI API. The Vercel project is also not linked to the GitHub repository, so Git pushes do not automatically deploy the latest web code.

The backend Docker stack is configured for local use. No public FastAPI host, production PostgreSQL, Redis/worker, Meilisearch, private object storage, SMTP or ClamAV deployment has been verified. TinyFish source adapter code exists, but the RAHGO backend API key is not configured. Payment tables/metadata exist; no payment checkout or verified payment-webhook provider integration is established. Expo source code and export checks exist; no EAS native build has been installed and tested on physical devices or released to stores.

Accordingly, distinguish:
1. Implemented in source — code and tests exist.
2. Connected in local runtime — the Docker stack and local environment have been configured and started.
3. Connected in production — service credentials, deployed infrastructure and frontend environment values are configured and live.
4. Accepted — end-to-end behavior has been tested, including security and failure cases.

No feature should be labelled complete until its required level is proven. Do not insert fake opportunity or university records to make the interface look populated.


## 22 December 2026 — homepage and public-flow update from supplied Complete Website Flow

- Replaced the six homepage category cards with the requested core set: Scholarships, Admissions, Jobs, Internships, Research, and Fellowships & Grants.
- The homepage latest-opportunities area now mounts the existing API-backed OpportunityFeed and requests up to four published records. It shows actual source-backed records only when the FastAPI API is configured; without the API URL it displays the existing explicit connection warning. No sample records or invented deadlines were added.
- Updated the desktop header to keep Home, Explore, Study Abroad, Jobs and Internships prominent, with secondary discovery routes grouped under More.
- Added a dedicated mobile hamburger menu with public navigation links; CSS keeps the existing reduced-motion and responsive behavior.
- Added route aliases for /admissions, /jobs/pakistan, /jobs/international, /internships/pakistan and /internships/international in the catch-all public category route. The canonical detailed route names remain available.
- The homepage retains the concise hero, 3D globe artwork, popular searches, how-it-works steps, AI discovery explanation, CTA and footer.
- This is a frontend route and presentation integration. The production API and database remain unconfigured in Vercel, so the homepage cannot display live records until NEXT_PUBLIC_RAHGO_API_URL points to a deployed FastAPI service with published, reviewed database records.
- Student account, documents, admin and organization functionality must continue to be evaluated against backend connection and authorization; UI visibility is not evidence of production connectivity.


## 22 December 2026 — production deployment and route acceptance

- The latest frontend source was deployed to Vercel production as deployment `dpl_41YoW1A2zqqj2eWVSd5GmeQuS92c`, alias `https://rahgo.vercel.app`, state READY.
- The production build compiled successfully, passed TypeScript validation and generated 12 static pages.
- Production HTTP smoke tests returned 200 for `/`, `/admissions`, `/jobs/pakistan`, `/jobs/international`, `/internships/pakistan`, `/internships/international`, `/login`, `/admin/login` and `/scholarships`.
- The first smoke test exposed that nested category aliases were not being resolved because the catch-all route only checked one-segment category names. The route resolver and category-filter condition were corrected to look up the full slash-separated path; the full production source was redeployed and the nested route tests then passed.
- GitHub Actions run 179 (commit `41c9044`) passed backend tests, Next.js frontend build and Expo Android/iOS export checks. The subsequent nested-route correction was also built successfully by Vercel.
- Vercel still reports 2 dependency vulnerabilities (1 moderate, 1 high). They remain open and require an exact npm audit report; no force upgrade was applied.
- This deployment updates the website frontend only. It does not provision or connect the FastAPI backend, PostgreSQL, Redis workers, Meilisearch, SMTP, object storage, TinyFish API key or payment provider. The homepage feed therefore truthfully shows a database connection state until the API is configured. User and admin screens must not be represented as production-connected until the backend URL and required services are live.
- The GitHub repository remains not linked to Vercel for automatic deployments; this production deployment was uploaded from the committed source files.


## 22 December 2026 — live-service connection audit

- Rechecked the Vercel project `rahgo`: the project has no configured environment variables and no installed account/project integrations. The production URL `/api/v1/health` currently resolves to the Next.js 404 page, not FastAPI.
- Rechecked the connected Render workspace: no services or databases currently exist. No Render PostgreSQL or FastAPI service is deployed.
- The existing repository does contain FastAPI routes, SQLAlchemy models, Alembic migrations, account registration/login services, an RSS worker, and a read-only TinyFish adapter. These are source-code foundations, not proof of deployed or connected services.
- Fixed the FastAPI health response so a missing or unreachable database reports `degraded` rather than incorrectly reporting `healthy`.
- Removed the static “No approved public listings…” notice from category routes. Category pages now rely on the live feed component for its actual API connection, loading, error and empty states; a static notice will no longer contradict real API results.
- TinyFish wallet balance observed during this audit: USD 5.216; automatic reload is unconfigured. This wallet balance does not expose an API key to the RAHGO backend.
- Official-source discovery found current candidates including the Stipendium Hungaricum 2027/28 programme (official deadline 15 January 2027, 14:00 CET) and several UNESCO / UN internship notices with deadlines in late December 2026 or early January 2027. These are source discoveries only; none has been inserted into PostgreSQL or approved for public publication.
- Remaining hard blockers: a durable production PostgreSQL plan (the no-cost Render database option is time-limited and unsuitable as a permanent production data store), a deployed FastAPI service, server-side TinyFish API key, email delivery credentials, and production environment variables. Do not publish discovered records until source/eligibility/deadline fields have been checked and an administrator approves them.
- No paid resources were created and no automatic wallet reload was enabled.

## 22 December 2026 — category feed routing correction

- Updated `app/[...slug]/page.tsx` so category routes pass the matching opportunity `kind` to the public API instead of requesting an unfiltered list for every category.
- Added country scoping for Pakistan jobs/internships, exclusion of Pakistan for international jobs/internships, and remote work-arrangement filtering for remote jobs/internships.
- Made both `/university-admissions` and `/admissions` use the university programme feed.
- This is a frontend query-routing correction only. It does not connect a production API or database, create opportunity records, approve sources, or publish unverified listings.
- GitHub commit: `8e976235603dda2cf910884aee87efbed8dc37bb`.


## 22 December 2026 — verified free-hosting and live-data decision

### Confirmed live infrastructure state
- Vercel project `rahgo` exists on the Hobby plan and has the production domain `https://rahgo.vercel.app`.
- Latest Vercel project read returned a READY production deployment. The project has no configured environment variables.
- The Vercel project is not linked to the GitHub repository; Git pushes are not yet proven to trigger deployments.
- Render workspace has no web services and no PostgreSQL instances. Render rejected the attempted free PostgreSQL creation with HTTP 402 requesting payment information. Render is not part of the $0 plan.
- No production database, API, SMTP, object storage, Redis, Meilisearch, or AI API credential is currently connected.

### $0 hosting target (subject to each provider's published free quotas)
- Web frontend: existing Vercel Hobby project.
- FastAPI backend: a separate Vercel Hobby project from the same private repository, with repository root set to `backend`; this is a planned deployment, not yet created or tested.
- PostgreSQL: Neon Free, because its published free plan currently includes 1 GB per project and 100 CU-hours/month and does not pause solely for inactivity. Projects suspend when compute or network allowances are exhausted.
- Private document objects: Cloudflare R2 Standard free allowance, up to 10 GB-month, 1 million Class A operations and 10 million Class B operations monthly. Must configure a private bucket, server-side encryption, signed short-lived access and malware scanning before enabling user uploads.
- Search: PostgreSQL full-text search first; defer Meilisearch until a genuinely free always-on host is available.
- Scheduled source refresh: bounded scheduled GitHub Actions or a secured Vercel Cron endpoint; do not run Celery worker/beat as permanent processes on Vercel Functions.
- Email: not selected or connected. Account registration must remain disabled until an SMTP provider and sender domain are configured and delivery is tested.
- AI discovery: disabled by default. Do not spend TinyFish wallet credits or rely on paid AI APIs under the $0 rule. Use public RSS/API feeds where allowed; all discovered records remain pending human approval.

### Live-data rules
- Connect only public official RSS feeds or documented public APIs, or sources whose terms explicitly allow the intended access.
- Do not bypass login, paywalls, CAPTCHA, robots/access controls or rate limits.
- Preserve original provider URL, retrieval timestamp, source identifier and evidence for each field.
- Never publish unreviewed or unverified discoveries. Expired or withdrawn listings must be marked accordingly.
- If a source blocks access or offers no permitted feed/API, show it as unavailable rather than scraping around controls.
- Public listings can be live only after the database, approved-source ingestion and admin review are operational.

### Known limits and launch blockers
- Free-tier quotas are not production guarantees, and providers can change terms. Usage must be monitored and hard limits kept below free allowances.
- Neon Free currently has limited compute and egress; exceeding quota suspends compute until reset. It is not a substitute for backups.
- R2 free allowance is capped; user uploads must have strict size/type limits and private access.
- Vercel Hobby has request/compute quotas and no long-running worker guarantee.
- The existing TinyFish adapter requires a server-side API key and is read-only. It is not enabled.
- Before production accounts: create Neon and Cloudflare accounts/buckets, create/link the API Vercel project, add secrets through provider dashboards, run migrations, verify CORS/auth cookies, test health and CRUD, and prove a backup/export/restore procedure.
- Do not enable payments, paid plans, paid AI, or any metered overage that could violate the strict $0 budget.

### Next implementation order
1. Make FastAPI compatible with Vercel's Python runtime and deploy it as a separate Vercel project.
2. Connect a Neon Free PostgreSQL instance and run migrations.
3. Connect Cloudflare R2 private document storage and test encryption/access boundaries.
4. Implement permitted public RSS/API source ingestion with a human review queue.
5. Enable registration only after email delivery and account security tests pass.
6. Revisit workers, advanced search, AI and mobile push only if they fit the $0 limits.

The platform is not yet a complete live service. This plan records the free architecture and verified blockers; it does not claim any provider account or data feed has been connected.

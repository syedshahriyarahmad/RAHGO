# RAHGO AI and source-integration gap audit

Last checked: 22 December 2026. This supplements the 20-phase master roadmap; it does not replace it.

## Added in this revision

| Item | Added | Current state |
|---|---|---|
| AI Agent Control Center | `/admin/ai-agents` | Read-only frontend preview. It is not protected by production admin login yet. |
| Specialized agent registry | `config/ai-agents.ts` | 12 roadmap roles are defined. None is enabled for unattended production execution. |
| Source Manager | `/admin/sources` | Candidate sources and validation status are visible. Approve/pause/CRUD actions are not connected to a database. |
| Source candidate registry | `config/source-candidates.ts` | Six official-source candidates recorded with per-source status and last-check date. |
| TinyFish Agent adapter | `backend/app/integrations/tinyfish.py` | Server-side read-only prototype, fixed source allowlist, no arbitrary URL input, API key required, no publish capability. |
| FastAPI foundation | `backend/app/main.py` | Health endpoint only. No admin or agent execution API is exposed yet. |
| Environment template | `backend/.env.example` | Secret names only; no real keys or passwords committed. |
| TinyFish documentation | `docs/TINYFISH_INTEGRATION.md` | Official API details, server-side secret handling and source safety rules. |
| Backend tests | `backend/tests/test_tinyfish.py`, `backend/tests/test_health.py` | Mock-based tests for fail-closed behavior, allowlisting and private review status. |

## TinyFish source-validation pilot

A TinyFish Agent run was executed from the connected TinyFish workspace against the public EURAXESS Jobs search page on 22 December 2026. It found the page publicly readable without signing in and returned five sample job records with their displayed deadlines and exact detail URLs. The result was used to validate source accessibility only. No listing was inserted into the RAHGO database or published.

Additional public-page checks:
- European Commission — scholarships and funding: public information/referral page fetched.
- Chevening — scholarships: public programme page fetched.
- UN Careers: public homepage fetched; the tested `/internship` route redirected to the home page, while job-feed links were exposed for further validation.
- United Nations Volunteers: public programme information page fetched; actual assignments are surfaced through the Unified Volunteering Platform.
- DAAD: paused. Its official notice reported a cyber incident on 17 December 2026 and that affected systems were taken offline. Recheck the official status before any future source approval.

Every candidate remains `pending-admin-approval` or `paused`. A readable page does not establish permission for recurring collection. Terms, robots rules, API/RSS options and copyright limits still require review.

## Not yet implemented — master roadmap requirements

### Core platform dependencies
1. PostgreSQL schema and migrations for agents, tasks, runs, source records, evidence, publishing reviews and audit logs.
2. FastAPI deployment, health monitoring and production environment configuration.
3. Secure user and admin authentication, Super Admin bootstrap, MFA, role/permission checks and protected admin routes.
4. GitHub-to-Vercel CI/CD and a separate backend deployment.

### AI/source operations
5. Persistent source CRUD, approval/rejection, collection method, robots/terms review, schedule, reliability and source history.
6. Durable background worker queue (Redis/Celery or equivalent), retries, concurrency limits, budgets and emergency stop.
7. A production Agent Control API with authenticated start/pause/stop/retry actions and PostgreSQL audit history.
8. Extraction, eligibility, verification, duplicate and quality-check pipeline with structured evidence and provenance.
9. Human review queue with Approve / Reject / Request correction. Publishing must be a separate permission and cannot be triggered by the AI adapter.
10. TinyFish API key belonging to the RAHGO deployment owner, stored in backend secrets. The TinyFish workspace used for this chat's pilot is not automatically connected to the RAHGO deployment.
11. TinyMonitor integration for source changes, deadline rechecks and expiration proposals.
12. Tests against a staging PostgreSQL database and a RAHGO-owned TinyFish API key.

### Downstream roadmap work
13. Real published opportunity catalogue and search/indexing.
14. User workspace: saved items, applications, reminders, calendar and private documents.
15. Organization verification and listing submissions.
16. AI user tools: recommendations, eligibility explanations, CV assistance, translation and application preparation.
17. Billing, payments, webhooks and refunds.
18. React Native/Expo Android and iOS apps.
19. Localization, RTL, full security/accessibility/performance/privacy audit, beta and launch operations.

## Safety/acceptance rule

The frontend status is not evidence of a running agent. The TinyFish adapter is not a production workflow until the API key is installed on the backend, source permissions are approved, run events and results are persisted, admin RBAC is enforced, tests pass against the deployed services, and every new listing stops at the human review queue.

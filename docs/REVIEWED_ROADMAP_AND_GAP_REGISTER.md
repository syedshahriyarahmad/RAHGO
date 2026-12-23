# RAHGO reviewed roadmap and gap register

Reviewed against the repository branch `backend-hardening` on 23 December 2026 and the owner's latest product requirements.

This document supplements the supplied RAHGO master roadmap. It does not authorize deployment, paid services, automatic publication, or changes to the owner's $0 budget rule.

## Product goal

RAHGO is a global opportunity discovery and application-organization platform. Its first release must reliably connect four things:

1. Source-backed opportunity records.
2. Human verification and controlled publication.
3. Public search and official provider links.
4. Secure student accounts with saved opportunities and application tracking.

The first release is not complete merely because routes or dashboard cards render. Each workflow must work against the shared backend and database.

## Keep the existing product direction

- One universal search as the main entry point.
- Simple homepage with restrained 3D/animation, clear categories and real database content.
- Scholarships, admissions, universities, countries, jobs, internships, fellowships, grants, research, competitions, conferences and courses.
- Separate public, student, administrator and organization experiences.
- English-first design with localization architecture and RTL support.
- PostgreSQL as the source of truth.
- Human approval before a listing becomes public.
- Public discovery and official application links remain free.
- No fabricated listings, invented metrics, unsupported eligibility claims or fake verification badges.

## Critical corrections to the earlier feature list

1. **Do not equate a page with a working feature.** A route, preview card or disabled form is not a connected workflow.
2. **Do not equate a database row with a public opportunity.** A listing must have an approved source, permitted collection method, matching evidence for populated facts, authorized reviewer approval and a publish state.
3. **Do not label all listings simply “verified.”** Show the source, last-checked date, relevant field evidence and a clear status. Verification is time-bound and field-specific.
4. **Do not enable account registration until email delivery and abuse controls are tested.** The API implementation alone does not prove SMTP works.
5. **Do not enable document uploads until private storage, server-side encryption, malware scanning, owner-only access and restore behavior are tested.**
6. **Do not require Meilisearch for the first release.** Start with PostgreSQL search and add Meilisearch only when a free, reliable service is available.
7. **Do not start AI automation before manual listing CRUD and review are proven.** Keep AI execution disabled and all discovered items private until approved.
8. **Do not make payments or subscriptions a launch dependency.** Keep checkout disabled unless a no-cost, explicitly approved provider is available.
9. **Do not build the mobile app ahead of stable APIs.** Keep the Expo app as a later client of the same API.
10. **Do not deploy or publish without the owner's separate approval.** A green CI run is not deployment approval.

## Added missing requirements

### A. Opportunity lifecycle and trust

Every opportunity must support:

- Stable internal ID and human-readable slug.
- Category, subcategory, provider and provider organization.
- Original source URL and official provider URL, kept separately.
- Discovery timestamp and last-checked timestamp.
- Next review date and reviewer identity.
- Source permission/approval status.
- Field-level evidence for title, provider, official URL and every populated material claim (deadline, eligibility, nationality, funding, salary/stipend, fees, visa sponsorship and application URL).
- Review notes, decision reason and approval timestamp.
- Revision/change history with old value, proposed value, evidence and actor.
- Duplicate detection by canonical URL and normalized title/provider/date.
- Report/correction workflow for users.
- Broken-link and stale-record review.
- Explicit draft, pending review, needs correction, approved, published, expired, closed, withdrawn, rejected and archived states.
- Time-zone-aware deadlines; never infer an unknown time zone.
- Expiry must remove a record from public search without deleting its audit history.

Public labels must distinguish “published”, “source checked” and “deadline passed”. Never imply that RAHGO guarantees admission, a job, funding or provider decisions.

### B. Student privacy and account controls

Add to the student requirements:

- Secure server-side session lifecycle, logout-all-sessions and session/device review.
- Email verification, resend, password reset, generic responses and rate limiting.
- Consent version, timestamp and purpose; marketing consent must be separate and optional.
- Profile visibility set to private by default.
- Data export and account deletion request with identity confirmation, retention exceptions and completion audit.
- Notification preferences, frequency controls and unsubscribe.
- Multiple CV versions and document replacement history.
- Document expiry reminders where applicable.
- Per-application document checklist and explicit document selection.
- Explicit, revocable document-sharing authorization with recipient, purpose, selected files, expiry and access log. No automatic sharing or external application submission.
- Application notes, external application URL, applied date, interview details and status history.
- Clear distinction between user-entered notes and provider-confirmed status.

### C. Document security

- Private bucket only; no public object URLs.
- Random object keys; do not trust user-supplied storage paths.
- Validate extension, MIME type, file signature, file size and archive structure.
- Malware scan before downloads are enabled.
- Short-lived signed upload/download links.
- Check document ownership on every operation.
- Record upload, scan, download/share, replacement and deletion events.
- Define retention, deletion and backup policies.
- Do not claim encryption-at-rest until the storage service confirms it.
- If storage or scanner is unavailable, fail closed and keep the document unavailable.
- Document access by administrators must require a separate reason, permission and audit entry; default admin access is not allowed.

### D. Admin workflow and governance

- Separate administrator authentication and MFA.
- Roles: Super Admin, Content Admin, Reviewer, Moderator, Support Agent and Read-only Analyst.
- Fine-grained permissions, with no privilege escalation by content editors.
- Review assignment, workload filters and review queue.
- Evidence viewer and old/new value comparison.
- Approve, reject, request correction, archive and reopen actions with reasons.
- Two-person approval for high-risk actions such as changing permissions, deleting critical records or changing security settings.
- Bulk operations require preview and confirmation.
- Admin session list/revocation and login attempt monitoring.
- Immutable or append-only audit history for sensitive actions.
- Emergency pause for source collection and AI workers.
- Admin document access only through a separate audited authorization path.

### E. Search and discovery

- PostgreSQL full-text search first; use Meilisearch as an optional accelerator.
- Search must always re-check public visibility in PostgreSQL.
- Exclude draft, pending, rejected, expired, withdrawn and archived records by default.
- Sorting: relevance, newest, deadline soonest and last checked.
- Pagination and stable sorting.
- Category-specific filters:
  - Scholarships/admissions: degree, subject, nationality, academic score, language test, funding, tuition/application fee, country and deadline.
  - Jobs: location, remote/hybrid/onsite, employment type, experience, salary/currency, education and confirmed visa sponsorship.
  - Internships: paid/unpaid, stipend/currency, duration, field, education, nationality and work arrangement.
- Show “unknown/not stated” separately from “no fee”, “not required” or “not eligible”.
- Compare universities and opportunities only using normalized fields with source/date context.
- Application Readiness Checker must show missing requirements and confidence; it must not claim guaranteed eligibility.

### F. Source, taxonomy and data quality

- Source registry with owner, domain, canonical URL, category coverage, feed/API method, terms/robots review, permission decision, rate limit, schedule, health and pause state.
- Keep original provider as the primary source; third-party directories are discovery leads, not proof.
- Do not crawl login-protected pages, bypass CAPTCHA, access controls or rate limits, or ignore source terms.
- Taxonomy management for countries, currencies, time zones, degrees, subjects, skills, languages and opportunity categories.
- Data quality dashboard: missing fields, stale checks, duplicate candidates, broken URLs, deadline conflicts and unverified claims.
- Source and listing error queues with retry limits and failure visibility.
- Never silently discard failed ingestion or email jobs.

### G. Platform operations

- Structured API errors, request IDs, input validation and rate limits.
- API versioning and OpenAPI documentation.
- Health and readiness checks for database, schema/migration revision, email, storage, scanner, search and worker dependencies.
- Database backup and restore drills; free-tier backups must not be assumed.
- Error monitoring, job failure alerts, quota monitoring and incident log.
- Staging/test environment separated from production data.
- Security headers, CSRF/origin protections, dependency scanning and secret rotation process.
- Accessibility: keyboard operation, visible focus, contrast, semantic labels, screen readers and reduced-motion.
- SEO: canonical URLs, robots rules, sitemap, structured data and noindex for private/admin routes.
- Localization: reviewed translations, RTL layout, locale-aware dates/numbers/currencies and explicit time zones.
- Support tickets, moderation reports and privacy requests.
- Email delivery tracking, retry policy, bounce handling and unsubscribe enforcement.

## Updated delivery order

### Stage 1 — Repository, backend and database reliability (current priority)

1. Audit repository instructions, current branch, diffs and CI.
2. Fix backend startup/runtime errors and configuration validation.
3. Configure the server-only Supabase PostgreSQL connection.
4. Run reviewed Alembic migrations in a controlled environment.
5. Verify all expected tables, columns, constraints, indexes and migration revision.
6. Test public API, user API and admin API against a real test database.
7. Add structured errors, request IDs, rate limits and API documentation.
8. Confirm secrets are server-only and have safe lengths/format.
9. Keep all deployment operations paused until owner approval.

**Exit test:** clean backend startup; database connection and migration state verified; CRUD and authorization tests pass; no destructive migration path.

### Stage 2 — Manual admin and opportunity trust workflow

1. Provision first Super Admin through the one-time bootstrap.
2. Confirm MFA and role/permission enforcement.
3. Create and edit a draft opportunity.
4. Add official source and field-level evidence.
5. Review, reject/request correction or approve.
6. Publish only with source permission, evidence and MFA publisher permission.
7. Record revision and audit history.
8. Test expired, withdrawn, rejected and archived states.

**Exit test:** pending or rejected records cannot appear in any public API, homepage feed, search index or sitemap.

### Stage 3 — Public opportunity discovery

1. Connect category pages to real published records.
2. Connect universal search to PostgreSQL.
3. Implement filters, sorting, pagination and category-specific fields.
4. Build source-aware opportunity details.
5. Add compare and readiness checker.
6. Add correction/report flow.
7. Validate SEO and accessibility.

**Exit test:** visitor can search and filter real approved listings, inspect evidence context and open the official application page.

### Stage 4 — Student account and privacy workflows

1. Complete registration/login/logout and session controls.
2. Configure and test email verification and password recovery.
3. Complete profile and education records.
4. Add saved items and application status history.
5. Add reminders and notification preferences.
6. Configure private storage and malware scanning.
7. Add document checklists, expiry, export and deletion.
8. Add explicit document sharing only after access-control tests.

**Exit test:** two different users cannot read or change each other's profile, applications, reminders or documents.

### Stage 5 — Organization and support

1. Verify organization identity/domain.
2. Add organization membership and role permissions.
3. Submit listings into admin review.
4. Add organization edit/withdraw workflows.
5. Add support tickets and moderation reports.
6. Add admin review and audit history.

### Stage 6 — Reliable operations and permitted automation

1. Source registry and permission reviews.
2. Approved RSS/API connectors only.
3. Scheduled discovery with bounded rate, retry and failure logging.
4. Duplicate, extraction and data-quality checks.
5. Deadline monitoring and broken-link rechecks.
6. AI-assisted recommendations/translation only with clear cost and evidence controls.
7. All discoveries remain pending human review.
8. Add budget cap, pause and kill switch.

### Stage 7 — Optional expansion

1. Mobile Android/iOS app against stable APIs.
2. More languages and RTL QA.
3. Payments/subscriptions only after explicit approval and provider review.
4. Advanced analytics and organization tools.
5. Public launch only after security, privacy, accessibility, recovery and acceptance testing.

## Release acceptance checklist

- [ ] Admin login is separate, MFA-protected and permission-checked.
- [ ] First-admin bootstrap is one-time and the temporary token is removed afterward.
- [ ] Source approval and collection permission are checked at publication.
- [ ] Populated material claims have matching evidence.
- [ ] Every publish/reject/correction action has reviewer and audit history.
- [ ] Public APIs, category pages, search and sitemap exclude non-public records.
- [ ] Expired/withdrawn records disappear from public discovery.
- [ ] Registration, verification and password reset work with real email delivery.
- [ ] Session and CSRF/origin protections are tested.
- [ ] User ownership tests cover profiles, saved items, applications, reminders and documents.
- [ ] Private documents are encrypted, scanned, owner-checked and access-logged.
- [ ] Export/deletion and retention rules are tested.
- [ ] Search filters, sorting and pagination are tested.
- [ ] Email and background job failures are visible and retry safely.
- [ ] Database backup restoration is demonstrated.
- [ ] Accessibility, security, dependency and performance checks pass.
- [ ] $0 budget is respected; no paid plan or billing-required resource is activated.
- [ ] Owner explicitly approves production deployment.

## Current known blockers (23 December 2026)

- The backend code exists, but its SQLAlchemy schema is not yet verified as installed in Supabase.
- The backend's server-only `DATABASE_URL` is not configured.
- The first Super Admin bootstrap token is not configured.
- SMTP credentials and sender are absent; email flows cannot be called operational.
- Redis/Celery, Meilisearch, private object storage and ClamAV are not configured; their integrations must remain disabled/fail-closed.
- AI execution and payment checkout remain disabled.
- The public catalog currently has 17 records: 14 pending review, 3 marked approved+verified, and 0 source records with both approval and collection permission approved. Therefore the public catalog must not display those 3 as publishable until source permission is resolved.
- No production deployment is authorized. Keep the website and backend deployment on hold.

## Implementation discipline

For every feature, record: requirement, backend route, database model, UI component, authorization rule, tests, configuration dependency and current status. Use these states: Not started, Code present, Configured, Tested, Operational. Never mark a feature operational based only on a route or successful build.


## Safe database migration handoff added (23 December 2026)

The repository now contains a manually triggered GitHub Actions workflow at `.github/workflows/backend-db-migrate.yml` and a schema verifier at `backend/scripts/verify_schema.py`.

- The workflow is not triggered by push or pull request; it only runs through GitHub Actions → workflow_dispatch.
- It requires the exact typed confirmation `MIGRATE RAHGO SCHEMA`.
- It reads the server-side repository secret `RAHGO_DATABASE_URL`; it never prints the connection string.
- It runs the reviewed forward-only Alembic migrations, then checks all 59 SQLAlchemy tables and the Alembic revision.
- It does not deploy the frontend or backend.

The workflow is prepared but cannot be run until the owner adds `RAHGO_DATABASE_URL` in GitHub repository Settings → Secrets and variables → Actions. The same connection URI must be added as server-only encrypted `DATABASE_URL` in the backend Vercel project for runtime use. Do not paste either credential into chat or commit it to Git.

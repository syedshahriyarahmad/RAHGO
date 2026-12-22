# RAHGO API — shared backend foundation

Python FastAPI service for the RAHGO web and future mobile clients.

## Implemented in source

- Normalized SQLAlchemy models for countries, organizations, universities, campuses, faculties, departments, study programmes, opportunities, sources, source relationships, eligibility rules, verification evidence, updates, AI tasks/runs, publishing reviews, users, profiles, sessions, admin roles/permissions, saved opportunities, applications, reminders, document metadata, alerts, organization membership/verification, billing, notifications, support, CMS, languages/translations, newsletter consent, ads, job logs and audit logs.
- One central opportunity table supports scholarship, admission, job, internship, fellowship, grant, research, competition, conference, volunteering, course, exchange and other kinds.
- Many-to-many university relationship enables scholarships and admissions to connect to participating universities and programmes.
- Public read-only endpoints: health, opportunity list/detail, universities, university detail, study programmes, country directory and universal search.
- Public queries only return published, non-archived opportunity records. New rows default to pending review and unverified.
- Initial Alembic migration and repeatable seed script for 61 country references and 19 official-source candidates; no fake university or opportunity records are seeded.
- Server-side, read-only TinyFish Agent adapter with fixed source-ID allowlist.

## Setup

1. Provision PostgreSQL and set `DATABASE_URL` in backend secret storage.
2. Install dependencies: `pip install -r requirements.txt`.
3. Migrate: `alembic upgrade head`.
4. Seed references: `python -m scripts.seed_reference_data`.
5. Run: `uvicorn app.main:app --host 0.0.0.0 --port 8000`.

## Not yet live

This backend is committed to GitHub but is not deployed. PostgreSQL credentials are not configured. Until a database is provisioned, data endpoints return HTTP 503; health exposes configuration/connection state. No real university or opportunity rows are included.

Admin write APIs, account registration/login/email verification, MFA, server-side RBAC, durable workers, Meilisearch, private object storage, email delivery, payments, mobile apps and reviewed translations still require implementation and deployment. Do not expose private account or admin routes without those protections.

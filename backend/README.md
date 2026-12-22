# RAHGO API — backend foundation

This directory is the planned FastAPI service for the RAHGO Next.js frontend.

## Current scope

- Server-side TinyFish Agent adapter for a fixed, read-only EURAXESS pilot.
- Source URL allowlisting; callers cannot provide arbitrary URLs.
- Missing API keys and failed/incomplete TinyFish runs fail closed.
- Adapter results are marked `pending_human_review`; the adapter has no publishing capability.

## Still required before production use

1. PostgreSQL connection and migrations for sources, agent runs, evidence, audit records and review tasks.
2. Admin authentication, MFA and role/permission checks on every admin endpoint.
3. FastAPI routes to persist run requests/events/results and enqueue tasks.
4. Redis/Celery or an equivalent durable worker queue, retry policy, per-source budgets and emergency stop.
5. TinyFish API key stored as a server-side secret in the backend hosting environment.
6. Terms/robots/source-permission review and administrator source approval for each connector.
7. Tests against a staging database and the user's own TinyFish API key.

The current Vercel project deploys the Next.js frontend only. This Python backend is not deployed by that project yet.

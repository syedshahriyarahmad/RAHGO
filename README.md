# RAHGO

**One Search. A World of Opportunities.**

RAHGO is being developed as a global opportunity discovery and career-management platform.

## Current project state

The repository contains the Next.js public website, an AI Agent Control Center preview, a Source Manager preview, a FastAPI health foundation, and a server-side TinyFish Agent adapter prototype. It is still not the complete platform: PostgreSQL migrations, admin/user authentication, durable AI run storage, worker orchestration, the RAHGO-owned TinyFish API key, live search, payment integration and React Native mobile apps remain unimplemented.

See:
- [Master roadmap](docs/MASTER_ROADMAP.md)
- [Implementation status and gap audit](docs/IMPLEMENTATION_STATUS.md)
- [AI agent and TinyFish gap audit](docs/AI_AGENT_GAP_AUDIT.md)
- [TinyFish integration setup and safety rules](docs/TINYFISH_INTEGRATION.md)
- [FastAPI backend foundation](backend/README.md)

## Local development

Requirements: Node.js 20 or newer and npm.

## Full local backend stack

1. Copy `backend/.env.example` to `backend/.env` and generate distinct long random values for `POSTGRES_PASSWORD`, `REDIS_PASSWORD`, `MEILI_MASTER_KEY` and `RAHGO_RATE_LIMIT_SECRET`. Configure SMTP before testing account registration. Do not commit the populated `.env` file.
2. Start PostgreSQL, Redis, Meilisearch, FastAPI, Celery worker and scheduler from the repository root:

```bash
docker compose --env-file backend/.env up --build
```

3. Check `http://localhost:8000/api/v1/health` and `http://localhost:8000/docs`.
4. The API service runs Alembic and seeds only country/language/source reference rows on startup. It does not seed fake scholarships, jobs or universities.
5. Stop with `docker compose down`. Persistent database/search/queue volumes remain; use `docker compose down -v` only when intentionally deleting local data.

The Docker stack is a local deployment path. It does not deploy the API to the public RAHGO site automatically.

```bash
npm install
npm run dev
```

Open http://localhost:3000.

Build for production:

```bash
npm run build
npm start
```

## Important product rules

- Public opportunity discovery and official application links remain free.
- New AI-discovered listings require authorized administrator approval before publication.
- Original provider sources and verification evidence must remain visible.
- Do not invent deadlines, funding, eligibility, provider endorsements or public opportunity records.
- User documents and personal information must remain private.
- Payment must not influence verification or organic relevance.
- Public pages must not expose internal schemas, private API routes, admin records, AI logs or user documents.

## Deployment

Production domain: https://rahgo.vercel.app

The Vercel project currently has no GitHub repository link for this repo, so Git pushes do not automatically create Vercel deployments. See the implementation status file before assuming automatic deployment is active.

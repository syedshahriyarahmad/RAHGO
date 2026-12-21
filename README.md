# RAHGO

**One Search. A World of Opportunities.**

RAHGO is being developed as a global opportunity discovery and career-management platform.

## Current project state

The repository currently contains the Next.js public website frontend and route previews. It is not yet the complete platform. The FastAPI backend, PostgreSQL database, authentication, search index, AI workers, payment integrations and React Native mobile application have not been implemented.

See:
- [Master roadmap](docs/MASTER_ROADMAP.md)
- [Implementation status and gap audit](docs/IMPLEMENTATION_STATUS.md)

## Local development

Requirements: Node.js 20 or newer and npm.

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

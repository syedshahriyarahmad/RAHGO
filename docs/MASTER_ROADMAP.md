# RAHGO master roadmap

Source: *RAHGO Master Website Roadmap and Frontend Design Guide* (14 pages, supplied 21 December 2026).

This is the working sequence for this repository. Complete and test each phase before beginning dependent work. Do not build later-stage integrations just to make preview screens appear operational.

## Product decisions

- Product: RAHGO — One Search. A World of Opportunities.
- Scope: Global opportunity discovery and career management.
- Primary Super Admin: Syed Shahriyar Ahmad; provision through a secure one-time bootstrap, never hard-code credentials.
- AI publishing: every new AI-discovered opportunity stays private until an authorized administrator approves it.
- Public discovery and official application links remain free.
- Web and mobile clients use one shared, versioned backend and one source of truth.
- Languages are architected from the start, but launched in manageable sets after translation QA.
- The public site must not expose internal schemas, private API routes, administrator records, AI logs, credentials or user documents.

## Connected product flow

External sources and organization submissions → permitted collection and AI/data checks → administrator evidence review → approved opportunity → public website, mobile search and user alerts.

Visitor journey: Homepage → search or category browse → search results → opportunity detail → official provider application.

User journey: Register → verify email → optional profile onboarding → dashboard → save opportunity → prepare and track application.

Administrator journey: Separate admin login → MFA → permission check → review evidence → approve, reject or request corrections → publish.

Organization journey: Register → identity/domain review → organization dashboard → submit listing → administrator review → approved public listing.

Payment journey: Select plan/service → backend checkout → provider payment → signed webhook validation → payment record → entitlement and receipt. Payment must never affect verification or organic ranking.

## Frontend design requirements

- Next.js + TypeScript for public web, admin and organization experiences.
- Responsive mobile-first layouts with a 12-column desktop grid and a content maximum around 1,200–1,280px.
- Deep navy (#14213D), confident blue (#2563EB), restrained teal (#14B8A6), white/light neutral surfaces.
- Readable sans-serif typography; 14–16px body text.
- White cards, subtle borders, modest radii and consistent spacing.
- Clear labels, one primary action per section and outlined/text secondary actions.
- Small hover/focus transitions only; support reduced motion.
- Keyboard navigation, visible focus, readable contrast, labels and screen-reader semantics.
- Homepage order: header; hero and universal search; popular searches/categories; latest and closing-soon listings; category and country discovery; three-step visitor journey; why RAHGO; AI and human review; organization CTA; guides and footer.
- Opportunity cards must not display fake ratings, invented funding, false urgency or unsupported verification badges.
- Footer links and newsletter controls should be included only when the corresponding content/service is maintained.

## Fixed 20-phase development sequence

| Phase | Build | Completion check |
|---|---|---|
| 1 | Requirements, product rules, brand, sitemap and user journeys | Scope and page list accepted |
| 2 | UI/UX design system and responsive page designs | Desktop and mobile designs accepted |
| 3 | Repository, environments, hosting and CI/CD foundation | Development deployment works |
| 4 | Database schema, migrations and backend skeleton | Database and health API pass tests |
| 5 | User/admin authentication, roles and permissions | Separation and authorization tested |
| 6 | Public website, CMS, category and opportunity pages | Visitors browse real approved listings |
| 7 | Admin dashboard, opportunity CRUD and review queue | Admin can approve and manually publish |
| 8 | Search, filters, sorting and indexing | Search returns public listings only |
| 9 | Source manager and first permitted connectors | Collection produces traceable drafts |
| 10 | AI discovery, extraction, duplicate and quality checks | AI drafts always enter review queue |
| 11 | Monitoring, deadline updates and expiration workflow | Changes are detected and reviewed |
| 12 | User dashboard, saved items, tracker, alerts and documents | Ownership and access tests pass |
| 13 | Organization registration, verification and listings | Organization submissions require review |
| 14 | Plans, checkout, webhooks, billing and refunds | Payment lifecycle reconciles correctly |
| 15 | Mobile app using shared backend | Core Android/iOS journeys tested |
| 16 | Translations, RTL, localization and multilingual SEO | Reviewed language versions work |
| 17 | Security, accessibility, performance and privacy audit | No unresolved critical issues |
| 18 | Closed beta, feedback and corrections | Launch blockers resolved |
| 19 | Public launch and source/organization onboarding | Monitoring and support active |
| 20 | Growth, new languages, sources and improvements | Improvements guided by real usage data |

## Non-negotiable product rules

1. Public opportunity discovery and official provider application links stay free.
2. AI must not publish a new listing without authorized human approval.
3. Original source, retrieval date, review checks and update history are retained.
4. Never guarantee admission, employment, funding or selection.
5. User documents and personal profile information are private by default.
6. Payment never buys verification and sponsored placements are clearly labelled.
7. Website, admin portal, organization portal and mobile app use consistent backend permissions.
8. No unauthorized crawling, CAPTCHA/access-control bypass, fake listings or fabricated eligibility/deadline/funding claims.
9. Do not auto-submit external applications.
10. Do not store raw payment card details.

## First release acceptance test

An administrator can securely sign in, create an opportunity, review the source and details, approve and publish it. A visitor can find it through search, open its details and follow the official application link. A registered user can save the listing and track their application. This flow is the foundation for later AI, payment and mobile phases.


## Reviewed roadmap supplement — 23 December 2026

The original 20-phase roadmap remains the broad product sequence. For the expanded requirements, corrected feature gaps, acceptance tests, and current infrastructure blockers, use [`REVIEWED_ROADMAP_AND_GAP_REGISTER.md`](./REVIEWED_ROADMAP_AND_GAP_REGISTER.md). For verified code-versus-service status, use [`IMPLEMENTATION_STATUS.md`](./IMPLEMENTATION_STATUS.md). The supplement prioritizes backend/database readiness, manual evidence-backed publishing, public discovery and secure student workflows before AI, payments or mobile release. The detailed payment design and acceptance gates are in [`PAYMENT_SYSTEM_ROADMAP.md`](./PAYMENT_SYSTEM_ROADMAP.md) and the implementation status/release blockers are tracked in [`PAYMENT_SYSTEM_IMPLEMENTATION.md`](./PAYMENT_SYSTEM_IMPLEMENTATION.md). It does not authorize deployment or paid services.

import Link from "next/link";
import { notFound } from "next/navigation";

type Card = { title: string; description: string; href?: string; status?: string };
type RouteInfo = {
  title: string;
  kicker: string;
  description: string;
  notice?: string;
  cards?: Card[];
  section?: "admin" | "account" | "organization" | "auth" | "category" | "content";
};

const categoryNames: Record<string, string> = {
  jobs: "Jobs",
  "remote-jobs": "Remote Jobs",
  scholarships: "Scholarships",
  internships: "Internships",
  fellowships: "Fellowships",
  research: "Research Opportunities",
  grants: "Research and Grants",
  competitions: "Competitions",
  conferences: "Conferences and Events",
  events: "Conferences and Events",
  volunteering: "Volunteering",
  courses: "Courses",
  apprenticeships: "Apprenticeships",
  "startup-funding": "Startup Funding",
  awards: "Awards",
  "youth-exchange": "Youth Exchange",
  teaching: "Teaching Opportunities",
  creative: "Creative Opportunities",
  sports: "Sports Opportunities"
};

const staticPages: Record<string, RouteInfo> = {
  explore: { title: "Explore opportunities", kicker: "Discovery", description: "Browse opportunity categories, countries, fields and verified provider sources.", section: "category" },
  about: { title: "About RAHGO", kicker: "Our mission", description: "RAHGO is being designed as a transparent global discovery and career management platform. It helps people find opportunities and continue to the original provider.", section: "content" },
  contact: { title: "Contact RAHGO", kicker: "Get in touch", description: "Contact and support workflows will be enabled when the platform backend and verified support mailbox are configured.", section: "content" },
  help: { title: "Help centre", kicker: "Support", description: "Guidance for searching, checking original sources, saving opportunities and managing an application journey.", section: "content" },
  faq: { title: "Frequently asked questions", kicker: "Help and guidance", description: "Answers about listings, verification, eligibility, deadlines, accounts and applying through official providers.", section: "content" },
  guides: { title: "Career and application guides", kicker: "Learn", description: "Practical guides for eligibility checks, application preparation, CVs, interviews and opportunity safety.", section: "content" },
  pricing: { title: "Plans and services", kicker: "Transparent pricing", description: "Free discovery is the starting point. Optional user and organization plans will be configurable and will not be activated until payment providers are approved.", section: "content" },
  organizations: { title: "For organizations", kicker: "Partner with RAHGO", description: "Organizations will be able to verify their profile, submit opportunities and manage listings through a review workflow.", section: "organization" },
  "submit-opportunity": { title: "Submit an opportunity", kicker: "Provider submissions", description: "Opportunity submissions are intended for providers and authorized organizations. Every submission must pass administrator review before publication.", section: "organization" },
  privacy: { title: "Privacy policy", kicker: "Your information", description: "The production privacy policy must be finalized before user registration and document uploads are enabled.", section: "content" },
  terms: { title: "Terms of service", kicker: "Platform terms", description: "The production terms must be reviewed and approved before public account and payment services are enabled.", section: "content" },
  cookies: { title: "Cookie policy", kicker: "Website preferences", description: "Cookie categories and consent controls will be documented when analytics and optional tracking are configured.", section: "content" },
  "refund-policy": { title: "Refund policy", kicker: "Billing transparency", description: "Refund terms depend on the payment provider, service type and applicable consumer rules. No live payment service is active in this preview.", section: "content" },
  "verification-policy": { title: "Verification policy", kicker: "Trust and evidence", description: "RAHGO is designed to record the source and evidence behind individual checks. Verification does not guarantee selection or an outcome.", section: "content" },
  "advertising-policy": { title: "Advertising policy", kicker: "Sponsored content", description: "Sponsored placements must be clearly labeled and must never change an opportunity's eligibility, verification or publication status.", section: "content" },
  search: { title: "Search opportunities", kicker: "Find your next step", description: "Search is designed to support keywords, filters, eligibility, funding, deadlines and semantic relevance.", section: "category" },
  register: { title: "Create your RAHGO account", kicker: "Join RAHGO", description: "Account registration will include email verification, secure sessions and optional profile onboarding.", section: "auth", notice: "Registration is not connected to a live authentication backend yet. This page does not create an account or collect credentials." },
  login: { title: "Sign in to RAHGO", kicker: "Welcome back", description: "Secure sign-in is planned with verified email, password recovery, rate limits and optional multi-factor authentication.", section: "auth", notice: "Authentication is not connected to a live backend yet. Sign-in is disabled in this preview." },
  "forgot-password": { title: "Reset your password", kicker: "Account recovery", description: "Password recovery will use time-limited email verification links.", section: "auth", notice: "Password recovery is not connected to email delivery yet." },
  "verify-email": { title: "Verify your email", kicker: "Account security", description: "Email verification will activate an account only after the verification token is validated.", section: "auth", notice: "Email verification is not connected to a live mail service yet." },
  dashboard: { title: "Your dashboard", kicker: "Personal workspace", description: "The user workspace is designed to bring recommendations, saved opportunities, applications, reminders and documents together.", section: "account" },
  profile: { title: "Your profile", kicker: "Personal workspace", description: "Manage profile, education, skills, languages and opportunity preferences.", section: "account" },
  saved: { title: "Saved opportunities", kicker: "Personal workspace", description: "Keep a private list of opportunities you want to review later.", section: "account" },
  applications: { title: "Application tracker", kicker: "Personal workspace", description: "Track each application from saved and preparing through submitted, interview and final outcome.", section: "account" },
  calendar: { title: "Application calendar", kicker: "Personal workspace", description: "Plan deadlines, application tasks, interviews and reminders.", section: "account" },
  documents: { title: "Document workspace", kicker: "Private files", description: "Manage CVs, resumes, cover letters, motivation letters, certificates and academic documents using private storage.", section: "account" },
  notifications: { title: "Notifications", kicker: "Personal workspace", description: "Manage deadline alerts, application reminders, opportunity updates and account notifications.", section: "account" },
  "ai-assistant": { title: "RAHGO AI assistant", kicker: "AI workspace", description: "AI features are designed to explain available records, eligibility and application preparation while communicating uncertainty.", section: "account" },
  billing: { title: "Billing and subscription", kicker: "Account settings", description: "Review plan information, invoices and payment status after a verified billing provider is connected.", section: "account" },
  settings: { title: "Account settings", kicker: "Personal workspace", description: "Manage language, privacy, security, sessions and notification preferences.", section: "account" }
};

const adminModules: Card[] = [
  { title: "Overview", description: "Live system statistics from real records, not hard-coded counters.", href: "/admin" },
  { title: "Opportunity Management", description: "Draft, review, verify, publish, feature, archive and recheck opportunities.", href: "/admin/opportunities" },
  { title: "AI Agent Control Center", description: "Manage discovery, extraction, eligibility, verification, publishing and monitoring agents.", href: "/admin/ai-agents" },
  { title: "Source Manager", description: "Approve source domains, methods, schedules, reliability and collection history.", href: "/admin/sources" },
  { title: "Verification Center", description: "Review evidence, deadlines, application URLs, missing fields and reviewer notes.", href: "/admin/verification" },
  { title: "User Management", description: "Search users, review account status and handle support or suspension actions.", href: "/admin/users" },
  { title: "Organization Management", description: "Review organizations, verification, teams and submitted listings.", href: "/admin/organizations" },
  { title: "Payments and Transactions", description: "Reconcile payments, refunds, invoices and failed transactions.", href: "/admin/payments" },
  { title: "Subscription Plans", description: "Configure free, Plus, Pro and organization packages.", href: "/admin/plans" },
  { title: "Advertisement Manager", description: "Manage clearly labeled sponsored placements.", href: "/admin/advertisements" },
  { title: "CMS and Website Pages", description: "Edit homepage sections, guides, legal pages, banners and footer content.", href: "/admin/cms" },
  { title: "Newsletter Manager", description: "Manage subscriber consent, campaigns and delivery status.", href: "/admin/newsletter" },
  { title: "Notifications", description: "Configure user, organization and system notifications.", href: "/admin/notifications" },
  { title: "Support Center", description: "Review support tickets and response history.", href: "/admin/support" },
  { title: "Analytics and Reports", description: "Analyze search, publication, user and organization activity.", href: "/admin/analytics" },
  { title: "Categories", description: "Maintain opportunity categories and hierarchy.", href: "/admin/categories" },
  { title: "Countries", description: "Maintain country and region reference data.", href: "/admin/countries" },
  { title: "Languages and Translations", description: "Manage language catalogues, RTL settings and translation reviews.", href: "/admin/languages" },
  { title: "SEO Management", description: "Manage indexing, metadata, canonical URLs and sitemap health.", href: "/admin/seo" },
  { title: "Staff and Permissions", description: "Assign roles and least-privilege permissions.", href: "/admin/staff" },
  { title: "Security Center", description: "Review login attempts, MFA, active admin sessions and suspicious activity.", href: "/admin/security" },
  { title: "Audit Logs", description: "Review immutable records of administrative and system actions.", href: "/admin/audit-logs" },
  { title: "Backup and Recovery", description: "Check backup health and recovery procedures.", href: "/admin/backups" },
  { title: "Website Settings", description: "Configure platform-wide settings and feature flags.", href: "/admin/settings" },
  { title: "System Health", description: "Inspect API, database, queue, storage and search-index health.", href: "/admin/system-health" }
];

const accountCards: Card[] = [
  { title: "Recommendations", description: "Opportunity suggestions based on saved preferences." },
  { title: "Saved opportunities", description: "Private bookmarks and follow-up notes.", href: "/dashboard/saved" },
  { title: "Application tracker", description: "Track progress, notes, documents, reminders and final outcomes.", href: "/dashboard/applications" },
  { title: "Calendar", description: "Deadlines, tasks and interview reminders.", href: "/dashboard/calendar" },
  { title: "Documents", description: "Private CV, resume, cover letter and certificate storage.", href: "/dashboard/documents" },
  { title: "AI assistant", description: "Grounded summaries and preparation assistance.", href: "/dashboard/ai-assistant" },
  { title: "Notifications", description: "Deadline and application alerts.", href: "/dashboard/notifications" },
  { title: "Billing", description: "Plan, invoices and payment history.", href: "/dashboard/billing" },
  { title: "Profile and preferences", description: "Education, experience, languages and discovery preferences.", href: "/dashboard/profile" },
  { title: "Settings", description: "Security, sessions, privacy and language.", href: "/dashboard/settings" }
];

const mobileGroups = [
  { title: "Public screens", items: ["Splash", "Welcome", "Home", "Search", "Categories", "Opportunity details", "Country discovery", "Guides"] },
  { title: "Authentication screens", items: ["Register", "Login", "Email verification", "Password recovery"] },
  { title: "User workspace screens", items: ["Dashboard", "Profile", "Saved opportunities", "Applications", "Calendar", "Documents", "Notifications", "AI assistant", "Billing", "Settings"] },
  { title: "Organization screens", items: ["Organization login", "Organization dashboard", "Opportunity submission", "Listing management", "Billing"] },
  { title: "Limited admin screens", items: ["Approval alerts", "Urgent notifications", "Limited review actions; full administration remains on the protected web panel"] }
];

const mobileCapabilities = [
  "Push notifications for deadlines, saved searches and application updates.",
  "Deep links to opportunity details and relevant in-app screens.",
  "Saved opportunities with selected information available offline.",
  "Share opportunities through native share sheets.",
  "Private document upload with server-side ownership checks.",
  "Calendar reminders for deadlines, tasks and interviews.",
  "Biometric authentication where supported by the device and configured securely.",
  "Digital subscription purchases must follow the applicable Apple and Google billing policies."
];

const databaseGroups = [
  { title: "Authentication and user profiles", tables: [
    ["users", "id (UUID), full_name, email (unique), password_hash, status, email_verified_at, created_at, updated_at"],
    ["user_sessions", "id, user_id (FK), session_identifier, device_information, expires_at"],
    ["user_profiles", "id, user_id (FK), country, nationality, education_level, academic_field, graduation_year, experience_years, bio"],
    ["user_preferences", "id, user_id (FK), preferred_languages, preferred_countries, preferred_categories, funding_preferences"]
  ]},
  { title: "Administration and access control", tables: [
    ["admin_users", "id, display_name, email, password_hash, status, mfa_enabled, created_at"],
    ["admin_roles", "id, role_name"],
    ["admin_permissions", "id, permission_key, description"],
    ["admin_user_roles", "admin_user_id (FK), role_id (FK)"],
    ["admin_role_permissions", "role_id (FK), permission_id (FK)"],
    ["admin_activity_logs", "id, admin_user_id (FK), action, target_type, target_id, metadata, created_at"]
  ]},
  { title: "Opportunity catalogue and verification", tables: [
    ["opportunities", "id (UUID), title, slug, provider_id, category_id, description, country_id, funding_type, funding_amount, opening_date, deadline, deadline_timezone, duration, language_requirements, application_url, announcement_url, status, created_by, published_at, created_at, updated_at"],
    ["opportunity_categories", "id, name, slug, parent_id"],
    ["countries", "id, name, iso_code"],
    ["providers", "id, name, official_domain, organization_id, verification_status"],
    ["eligibility_rules", "id, opportunity_id, rule_type, rule_value, evidence_reference"],
    ["opportunity_sources", "id, opportunity_id, source_id, source_url, retrieved_at"],
    ["verification_records", "id, opportunity_id, check_type, result, evidence_url, reviewer_id, checked_at"],
    ["opportunity_updates", "id, opportunity_id, old_values, proposed_values, change_source, review_status, created_at"]
  ]},
  { title: "AI agents and publishing workflow", tables: [
    ["agents", "id, agent_name, agent_type, status, configuration"],
    ["agent_tasks", "id, agent_id, task_type, task_status, priority, scheduled_at"],
    ["agent_runs", "id, agent_id, started_at, finished_at, result, usage_cost"],
    ["source_discoveries", "id, source_url, source_name, discovery_status, review_status"],
    ["extraction_results", "id, task_id, extracted_data, evidence, quality_status"],
    ["publishing_reviews", "id, opportunity_id, reviewer_id, decision, notes, reviewed_at"],
    ["agent_logs", "id, agent_id, task_id, severity, message, created_at"]
  ]},
  { title: "User workspace", tables: [
    ["saved_opportunities", "id, user_id, opportunity_id, created_at"],
    ["applications", "id, user_id, opportunity_id, status, application_date, notes, created_at"],
    ["application_documents", "id, application_id, file_id, document_type"],
    ["application_reminders", "id, application_id, reminder_at, status"],
    ["search_alerts", "id, user_id, query, filters, frequency, status"]
  ]},
  { title: "Organizations", tables: [
    ["organizations", "id, name, domain, description, country, verification_status"],
    ["organization_users", "id, organization_id, user_id, role"],
    ["organization_listings", "id, organization_id, opportunity_id, listing_status"]
  ]},
  { title: "Payments and subscriptions", tables: [
    ["subscription_plans", "id, name, price, currency, billing_interval, features, status"],
    ["subscriptions", "id, user_id, plan_id, provider_subscription_id, status, start_date, renewal_date"],
    ["payments", "id, user_id, amount, currency, provider, provider_transaction_id, status, created_at"],
    ["invoices", "id, payment_id, invoice_number, total, currency, status"],
    ["refunds", "id, payment_id, amount, status"],
    ["payment_webhooks", "id, provider, event_id (unique per provider), event_type, processing_status, received_at"]
  ]},
  { title: "Platform services", tables: [
    ["notifications", "Notification delivery and read state"],
    ["reports", "User-submitted listing and safety reports"],
    ["support_tickets", "Support conversations and ticket status"],
    ["website_pages", "CMS-managed public pages"],
    ["translations", "Localized content and machine-translation review status"],
    ["advertisements", "Sponsored placements and disclosure metadata"],
    ["newsletter_subscribers", "Subscription consent and delivery status"],
    ["system_settings", "Controlled platform configuration"],
    ["feature_flags", "Feature availability by environment or cohort"],
    ["audit_logs", "Security and administrative event history"],
    ["background_job_logs", "Scheduled job state, attempts and errors"]
  ]}
];

const apiGroups = [
  { title: "Authentication", routes: ["POST /auth/register", "POST /auth/login", "POST /auth/logout", "POST /auth/refresh", "POST /auth/verify-email", "POST /auth/resend-verification", "POST /auth/forgot-password", "POST /auth/reset-password", "POST /auth/change-password", "POST /auth/mfa/enable", "POST /auth/mfa/verify"] },
  { title: "User profile", routes: ["GET /users/me", "PATCH /users/me", "GET /users/me/profile", "PUT /users/me/profile", "GET /users/me/preferences", "PUT /users/me/preferences", "DELETE /users/me"] },
  { title: "Opportunities", routes: ["GET /opportunities", "GET /opportunities/{id}", "GET /opportunities/slug/{slug}", "POST /opportunities", "PATCH /opportunities/{id}", "DELETE /opportunities/{id}", "GET /opportunities/featured", "GET /opportunities/latest", "GET /opportunities/closing-soon", "GET /opportunities/similar/{id}"] },
  { title: "Search", routes: ["GET /search", "POST /search/natural-language", "GET /search/suggestions", "POST /search/alerts", "GET /search/alerts", "DELETE /search/alerts/{id}"] },
  { title: "User dashboard", routes: ["GET /dashboard/overview", "GET /users/me/saved", "POST /users/me/saved/{opportunity_id}", "DELETE /users/me/saved/{opportunity_id}", "GET /users/me/applications", "POST /users/me/applications", "PATCH /users/me/applications/{id}", "DELETE /users/me/applications/{id}", "GET /users/me/reminders", "POST /users/me/reminders"] },
  { title: "Documents", routes: ["GET /documents", "POST /documents/upload", "GET /documents/{id}", "DELETE /documents/{id}"] },
  { title: "AI assistant", routes: ["POST /ai/search", "POST /ai/eligibility-check", "POST /ai/opportunity-summary", "POST /ai/cv-review", "POST /ai/cover-letter", "POST /ai/motivation-letter", "POST /ai/translation", "GET /ai/usage"] },
  { title: "Admin APIs", routes: ["POST /admin/auth/login", "POST /admin/auth/logout", "GET /admin/overview", "GET /admin/opportunities", "POST /admin/opportunities", "PATCH /admin/opportunities/{id}", "POST /admin/opportunities/{id}/approve", "POST /admin/opportunities/{id}/reject", "POST /admin/opportunities/{id}/publish", "POST /admin/opportunities/{id}/archive", "GET /admin/users", "PATCH /admin/users/{id}/status", "GET /admin/organizations", "POST /admin/organizations/{id}/verify", "GET /admin/reports", "GET /admin/analytics", "GET /admin/audit-logs", "GET /admin/system-health"] },
  { title: "AI agent APIs", routes: ["GET /admin/agents", "GET /admin/agents/{id}", "POST /admin/agents/{id}/start", "POST /admin/agents/{id}/pause", "POST /admin/agents/{id}/stop", "POST /admin/agents/{id}/retry", "GET /admin/agents/{id}/runs", "GET /admin/agents/tasks", "GET /admin/agents/logs", "GET /admin/agents/costs", "GET /admin/agent-discoveries", "GET /admin/agent-discoveries/{id}", "POST /admin/agent-discoveries/{id}/review"] },
  { title: "Source management", routes: ["GET /admin/sources", "POST /admin/sources", "GET /admin/sources/{id}", "PATCH /admin/sources/{id}", "DELETE /admin/sources/{id}", "POST /admin/sources/{id}/test", "POST /admin/sources/{id}/pause", "POST /admin/sources/{id}/resume", "GET /admin/sources/{id}/history"] },
  { title: "Organization APIs", routes: ["POST /organizations/register", "POST /organizations/login", "GET /organizations/me", "PATCH /organizations/me", "POST /organizations/opportunities", "GET /organizations/opportunities", "PATCH /organizations/opportunities/{id}", "GET /organizations/analytics"] },
  { title: "Payment APIs", routes: ["GET /billing/plans", "POST /billing/checkout", "GET /billing/subscription", "POST /billing/cancel", "POST /billing/portal", "GET /billing/invoices", "POST /billing/webhooks/{provider}"] }
];

const searchFeatures = [
  "Keyword and phrase search.",
  "Category and nested category filters.",
  "Country and nationality eligibility.",
  "Funding type and amount.",
  "Degree, education level and academic subject.",
  "Deadline, opening date and timezone.",
  "Language requirements and experience.",
  "Remote, hybrid and on-site status.",
  "Organization and provider filters.",
  "Semantic relevance and natural-language discovery."
];

function titleCase(value: string) {
  return value.split("-").filter(Boolean).map((part) => part.charAt(0).toUpperCase() + part.slice(1)).join(" ");
}

function resolveRoute(slug: string[]): RouteInfo | null {
  const path = slug.join("/");
  if (path === "platform-architecture" || path === "architecture") {
    return { title: "RAHGO platform architecture", kicker: "Product and engineering blueprint", description: "A shared architecture for web, Android and iOS, secure user workspaces, reviewed opportunity publishing, modular APIs and searchable public records." };
  }
  if (["mobile-app", "database-architecture", "api-reference", "search-architecture"].includes(path)) {
    const pages: Record<string, RouteInfo> = {
      "mobile-app": { title: "RAHGO mobile application", kicker: "Android and iOS · React Native + Expo", description: "Mobile screens and capabilities designed alongside the web platform." },
      "database-architecture": { title: "PostgreSQL database architecture", kicker: "Data model", description: "Core entities, relationships, ownership checks, record history and payment-event integrity." },
      "api-reference": { title: "API endpoint architecture", kicker: "FastAPI · /api/v1", description: "The planned versioned API surface for users, organizations, administration, AI agents and billing." },
      "search-architecture": { title: "Search engine architecture", kicker: "PostgreSQL + Meilisearch", description: "PostgreSQL remains the source of truth; Meilisearch indexes only approved public opportunity fields." }
    };
    return pages[path];
  }
  if (slug[0] === "countries" && slug[1]) {
    const country = titleCase(slug[1]);
    return { title: country + " opportunities", kicker: "Country discovery", description: "Explore opportunities associated with " + country + ", including nationality eligibility and provider-specific conditions.", section: "category" };
  }
  if (slug[0] === "fields" && slug[1]) {
    const field = titleCase(slug[1]);
    return { title: field + " opportunities", kicker: "Study and career fields", description: "Explore opportunities by academic subject, professional field and eligibility.", section: "category" };
  }
  if (slug[0] === "opportunity" && slug[1]) {
    return { title: "Opportunity details", kicker: "Opportunity record", description: "This detail route is available. A full record is shown only after a verified opportunity is stored and approved for publication.", notice: "No live opportunity record is attached to this URL yet. RAHGO must not invent a provider, deadline, funding amount or eligibility condition." };
  }
  if (slug[0] === "guides" && slug[1]) {
    return { title: titleCase(slug.slice(1).join("-")), kicker: "Career and application guide", description: "A guide page route is available for practical application advice and source-checking information.", section: "content" };
  }
  if (slug[0] === "admin") {
    const section = slug.slice(1).join("-");
    const selected = adminModules.find((item) => item.href === path || item.href === "/admin/" + section);
    return {
      title: section ? (selected?.title || titleCase(section)) : "Super Admin control center",
      kicker: "Protected web administration",
      description: section ? (selected?.description || "Administrative workspace module.") : "A central workspace for opportunity review, source governance, users, organizations, billing, security and system health.",
      section: "admin",
      notice: "Admin authentication, role permissions, MFA and live backend data are not connected yet. This frontend preview exposes no administrative records or operational controls."
    };
  }
  if (slug[0] === "organization") {
    const section = slug.slice(1).join("-");
    const organizationPages: Record<string, RouteInfo> = {
      register: { title: "Organization registration", kicker: "Partner onboarding", description: "Create an organization profile and submit it for verification.", section: "organization" },
      login: { title: "Organization login", kicker: "Partner portal", description: "Sign in to manage verified organization details and opportunity submissions.", section: "auth" },
      dashboard: { title: "Organization dashboard", kicker: "Partner workspace", description: "Manage your organization profile, team, listings, renewals, billing and analytics.", section: "organization" },
      opportunities: { title: "Organization listings", kicker: "Partner workspace", description: "Submit, update and monitor opportunity listings through administrator review.", section: "organization" },
      billing: { title: "Organization billing", kicker: "Partner workspace", description: "Review packages, invoices and listing services when billing is configured.", section: "organization" }
    };
    return organizationPages[section] || { title: "Organization portal", kicker: "Partner workspace", description: "Organization verification, team access and opportunity submissions.", section: "organization" };
  }
  if (slug[0] === "dashboard") {
    const section = slug.slice(1).join("-");
    const known = staticPages[section] || staticPages.dashboard;
    return { ...known, section: "account" };
  }
  if (slug[0] === "user") {
    const section = slug.slice(1).join("-");
    return staticPages[section] || staticPages.dashboard;
  }
  if (slug.length === 1 && categoryNames[slug[0]]) {
    const name = categoryNames[slug[0]];
    return { title: name, kicker: "Opportunity category", description: "Discover " + name.toLowerCase() + " from original providers. Public listings must be source-checked, reviewed and approved before they appear here.", section: "category" };
  }
  return staticPages[path] || null;
}

function ArchitecturePage({ mode }: { mode: "all" | "mobile" | "database" | "api" | "search" }) {
  const showMobile = mode === "all" || mode === "mobile";
  const showDatabase = mode === "all" || mode === "database";
  const showApi = mode === "all" || mode === "api";
  const showSearch = mode === "all" || mode === "search";
  return (
    <>
      {showMobile && <section className="route-section" id="mobile">
        <div className="route-section-head"><h2>12. Mobile application</h2><p>React Native and Expo applications for Android and iOS, developed alongside the web platform.</p></div>
        <div className="route-grid">{mobileGroups.map((group) => <article className="route-card" key={group.title}><h3>{group.title}</h3><ul className="route-list">{group.items.map((item) => <li key={item}>{item}</li>)}</ul></article>)}</div>
        <div className="route-section"><div className="route-section-head"><h2>Mobile capabilities</h2><p>Platform-native experiences with privacy and access control.</p></div><ul className="route-list">{mobileCapabilities.map((item) => <li key={item}>{item}</li>)}</ul></div>
      </section>}
      {showDatabase && <section className="route-section" id="database">
        <div className="route-section-head"><h2>13. PostgreSQL database architecture</h2><p>UUID primary keys where appropriate, foreign keys, indexed search fields, transactions, history and strict ownership checks.</p></div>
        {databaseGroups.map((group) => <div className="route-group" key={group.title}><h3>{group.title}</h3>{group.tables.map(([name, fields]) => <div className="route-table-card" key={name}><h4>{name}</h4><p>{fields}</p></div>)}</div>)}
        <div className="route-card"><h3>Database security and integrity rules</h3><ul className="route-list">{["Use UUID primary keys where appropriate and enforce foreign-key relationships.","Add indexes for frequently searched and joined fields.","Use transactions for related state changes and maintain record history.","Enforce unique constraints for email addresses and provider event IDs.","Apply ownership checks to private user records and uploaded documents.","Separate public data from private profile, application and document data.","Encrypt sensitive information and avoid collecting unnecessary personal data.","Never store raw payment card details.","Verify webhook signatures, enforce idempotency and reconcile provider payment state."] .map((item) => <li key={item}>{item}</li>)}</ul></div>
      </section>}
      {showApi && <section className="route-section" id="api">
        <div className="route-section-head"><h2>14. Versioned API architecture</h2><p>Base path: <code>/api/v1</code>. Protected endpoints require authentication, authorization and ownership validation.</p></div>
        {apiGroups.map((group) => <div className="route-group" key={group.title}><h3>{group.title}</h3><ul className="route-list">{group.routes.map((route) => <li key={route}><code>{route}</code></li>)}</ul></div>)}
      </section>}
      {showSearch && <section className="route-section" id="search">
        <div className="route-section-head"><h2>15. Search engine design</h2><p>PostgreSQL is the source of truth. Meilisearch is the fast public search index.</p></div>
        <div className="route-grid">{searchFeatures.map((feature) => <article className="route-card" key={feature}><p>{feature}</p></article>)}</div>
        <div className="route-alert"><strong>Public-indexing rule</strong>Only published and approved opportunity fields may be indexed. Unpublished, rejected or private records must never appear in public search. Reindex after publication or approved material changes.</div>
      </section>}
    </>
  );
}

export default async function RoutedPage({ params }: { params: Promise<{ slug: string[] }> }) {
  const { slug } = await params;
  const path = slug.join("/");
  const info = resolveRoute(slug);
  if (!info) notFound();

  const mode = path === "mobile-app" ? "mobile" : path === "database-architecture" ? "database" : path === "api-reference" ? "api" : path === "search-architecture" ? "search" : "all";
  const isArchitecture = ["platform-architecture", "architecture", "mobile-app", "database-architecture", "api-reference", "search-architecture"].includes(path);
  const cards = info.section === "admin" ? (path === "admin" ? adminModules : adminModules.filter((item) => item.href === path || item.href?.startsWith(path + "/"))) :
    info.section === "account" ? accountCards :
    info.section === "organization" ? [
      { title: "Organization profile", description: "Name, domain, description, country and verification status." },
      { title: "Team access", description: "Invite team members and assign organization roles." },
      { title: "Opportunity submissions", description: "Submissions always enter administrator review before publication." },
      { title: "Listing management", description: "Track listing status, corrections and renewals." },
      { title: "Billing and analytics", description: "Packages, invoices, listing performance and support." }
    ] :
    info.section === "category" ? [
      { title: "Browse by opportunity type", description: "Explore category-specific opportunities and guidance." },
      { title: "Check eligibility", description: "Review nationality, education, field, language and experience requirements." },
      { title: "Review original sources", description: "Confirm provider announcements and application instructions before applying." }
    ] :
    info.section === "auth" ? [
      { title: "Verified email", description: "Account activation follows successful email verification." },
      { title: "Secure sessions", description: "Session expiry, rate limiting and optional MFA are part of the planned authentication design." },
      { title: "Account recovery", description: "Time-limited password reset and verification flows." }
    ] : [
      { title: "Original sources first", description: "Provider links and evidence are central to each opportunity record." },
      { title: "Clear eligibility", description: "Important conditions and unknowns should be communicated without guessing." },
      { title: "Transparent updates", description: "Material changes and deadline checks should have a review history." }
    ];

  return (
    <div className="route-page">
      <header className="route-header">
        <div className="container route-header-inner">
          <Link href="/" className="route-brand"><span className="route-brand-mark">R</span> RAHGO</Link>
          <nav className="route-nav" aria-label="Page navigation">
            <Link href="/explore">Explore</Link>
            <Link href="/platform-architecture">Architecture</Link>
            <Link href="/mobile-app">Mobile app</Link>
            <Link href="/api-reference">API</Link>
            <Link href="/login">Login</Link>
          </nav>
        </div>
      </header>
      <main className="route-main">
        <section className="route-hero">
          <div className="container">
            <div className="route-kicker">{info.kicker}</div>
            <h1>{info.title}</h1>
            <p>{info.description}</p>
            <div className="route-actions">
              <Link href="/explore" className="route-button">Explore opportunities</Link>
              <Link href="/platform-architecture" className="route-button secondary">View platform architecture</Link>
            </div>
          </div>
        </section>
        <div className="container route-content">
          {info.notice && <div className="route-alert"><strong>Preview and integration status</strong>{info.notice}</div>}
          {isArchitecture ? <ArchitecturePage mode={mode} /> : <>
            {info.section === "admin" && path === "admin" && <div className="route-section-head"><h2>Administration modules</h2><p>These are planned modules. The live secure admin backend is not yet connected.</p></div>}
            {info.section === "account" && <div className="route-section-head"><h2>Personal workspace</h2><p>Application statuses are designed as SAVED, PREPARING, READY_TO_APPLY, APPLIED, ASSESSMENT, INTERVIEW, ACCEPTED, REJECTED and WITHDRAWN.</p></div>}
            <div className="route-grid">{cards.map((card) => <article className="route-card" key={card.title}>
              <h3>{card.title}</h3><p>{card.description}</p>
              {card.href && <small><Link href={card.href}>Open section →</Link></small>}
              {card.status && <small>{card.status}</small>}
            </article>)}</div>
            {info.section === "category" && <section className="route-section"><div className="route-section-head"><h2>Explore more categories</h2><p>Find related opportunity types.</p></div><div className="route-actions">{Object.entries(categoryNames).slice(0,12).map(([key,name]) => <Link className="route-pill" key={key} href={"/" + key}>{name}</Link>)}</div><div className="route-empty">Live opportunity data is not connected yet. This page does not invent listings, providers, funding amounts or deadlines.</div></section>}
            {info.section === "account" && <div className="route-alert"><strong>Private workspace status</strong>Authentication, PostgreSQL records, private file storage and notification delivery must be connected before personal data can be displayed or changed.</div>}
            {info.section === "admin" && <div className="route-alert"><strong>Security boundary</strong>Do not enter credentials or production data here. Actual administrative actions must be protected by server-side authentication, MFA, permission checks and audit logs.</div>}
            {info.section === "organization" && <div className="route-alert"><strong>Submission review rule</strong>Organization-submitted opportunities remain unpublished until the source and listing are reviewed and explicitly approved by an administrator.</div>}
            {info.section === "auth" && <div className="route-empty">No password or payment details are requested on this preview page. The real forms should be enabled only after backend validation, secure password hashing, email delivery and rate limiting are tested.</div>}
          </>}
          <section className="route-section">
            <div className="route-section-head"><h2>Related RAHGO resources</h2><p>Quick access to the main platform areas.</p></div>
            <div className="route-actions">
              <Link href="/about" className="route-pill">About</Link>
              <Link href="/organizations" className="route-pill">Organizations</Link>
              <Link href="/pricing" className="route-pill">Plans</Link>
              <Link href="/platform-architecture" className="route-pill">Architecture</Link>
              <Link href="/privacy" className="route-pill">Privacy</Link>
            </div>
          </section>
        </div>
      </main>
      <footer className="route-footer"><div className="container route-footer-inner"><span>© 2026 RAHGO · One Search. A World of Opportunities.</span><span><Link href="/">Home</Link> · <Link href="/privacy">Privacy</Link> · <Link href="/terms">Terms</Link></span></div></footer>
    </div>
  );
}

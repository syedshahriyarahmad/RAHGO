import Link from "next/link";
import { notFound } from "next/navigation";
import { SiteFooter, SiteHeader } from "@/components/site-shell";
import { ArrowRight, ShieldCheck, Search, Building2, ClipboardCheck, FileSearch } from "lucide-react";
import { OpportunityFeed, ProgrammeFeed, UniversityDirectoryFeed, UniversityDetailFeed, OpportunityDetailFeed, CountryInfoFeed } from "@/components/opportunity-feed";
import { AuthForms } from "@/components/auth-forms";
import { NewsletterTokenAction } from "@/components/newsletter-token-action";
import { CmsPageFeed } from "@/components/cms-page-feed";
import { SupportContactPanel } from "@/components/support-contact";
import { PaymentMethodsPanel } from "@/components/payment-methods-panel";
import { OrganizationWorkspace } from "@/components/organization-workspace";
import { studyDestinations, opportunityModules } from "@/config/platform-catalog";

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
  "study-abroad": "Study Abroad",
  "university-admissions": "University Admissions",
  admissions: "University Admissions",
  "universities": "Universities",
  "pakistan-jobs": "Pakistan Jobs",
  "jobs/pakistan": "Pakistan Jobs",
  "international-jobs": "International Jobs",
  "jobs/international": "International Jobs",
  "pakistan-internships": "Pakistan Internships",
  "internships/pakistan": "Pakistan Internships",
  "international-internships": "International Internships",
  "internships/international": "International Internships",
  "remote-internships": "Remote Internships",
  "exchange-programmes": "Exchange Programmes",
  "other-opportunities": "Other Opportunities",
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
  explore: { title: "Explore opportunities", kicker: "Discovery", description: "Browse opportunity categories, countries and fields. Public browsing does not require an account.", section: "category" },
  countries: { title: "Study destinations around the world", kicker: "Country directory", description: "Explore study destinations by region, then review country-specific universities, admissions and scholarships. Country directory entries do not imply that a current opportunity is available.", section: "category" },
  "how-it-works": { title: "How RAHGO works", kicker: "A clear visitor journey", description: "Search and browse freely, review opportunity details and continue to the original provider.", section: "content" },
  accessibility: { title: "Accessibility", kicker: "Inclusive access", description: "RAHGO is being built for keyboard navigation, visible focus, readable contrast, responsive layouts and reduced-motion preferences.", section: "content" },
  about: { title: "About RAHGO", kicker: "Our mission", description: "RAHGO is being designed as a transparent global discovery and career management platform. It helps people find opportunities and continue to the original provider.", section: "content" },
  contact: { title: "Contact RAHGO", kicker: "Get in touch", description: "Contact the RAHGO support team by email, phone or WhatsApp. Choose the channel that works best for you.", section: "content" },
  help: { title: "Help centre", kicker: "Support", description: "Guidance for searching, checking original sources, saving opportunities and managing an application journey. Contact RAHGO support by email, phone or WhatsApp if you need assistance.", section: "content" },
  faq: { title: "Frequently asked questions", kicker: "Help and guidance", description: "Answers about listings, verification, eligibility, deadlines, accounts and applying through official providers.", section: "content" },
  guides: { title: "Career and application guides", kicker: "Learn", description: "Practical guides for eligibility checks, application preparation, CVs, interviews and opportunity safety.", section: "content" },
  "payment-methods": { title: "Payment methods", kicker: "Manual payment information", description: "Review the available JazzCash, Easypaisa and UBL Digital transfer details. Contact RAHGO support before making a transfer.", section: "content" },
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
  register: { title: "Create your RAHGO account", kicker: "Join RAHGO", description: "Create a verified account to save opportunities, manage applications and receive alerts.", section: "auth" },
  login: { title: "Sign in to RAHGO", kicker: "Welcome back", description: "Sign in to access your saved opportunities and personal workspace.", section: "auth" },
  "forgot-password": { title: "Reset your password", kicker: "Account recovery", description: "Request a secure, time-limited password reset link.", section: "auth" },
  "verify-email": { title: "Verify your email", kicker: "Account security", description: "Use your one-time email verification link to activate your RAHGO account.", section: "auth" },
  "reset-password": { title: "Choose a new password", kicker: "Account recovery", description: "Reset your password using the one-time link sent to your email address.", section: "auth" },
  "newsletter-confirm": { title: "Confirm your newsletter subscription", kicker: "Email preferences", description: "Confirm that RAHGO may send you opportunity updates and deadlines.", section: "content" },
  "newsletter-unsubscribe": { title: "Unsubscribe from RAHGO emails", kicker: "Email preferences", description: "Use the email link to unsubscribe from newsletter updates.", section: "content" },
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

function titleCase(value: string) {
  return value.split("-").filter(Boolean).map((part) => part.charAt(0).toUpperCase() + part.slice(1)).join(" ");
}

function resolveRoute(slug: string[]): RouteInfo | null {
  const path = slug.join("/");
  if (["database-architecture", "api-reference", "search-architecture"].includes(path)) return null;

  if (path === "platform-architecture" || path === "architecture") {
    return { title: "How the RAHGO platform connects", kicker: "Public platform overview", description: "A shared experience connects public discovery, the personal workspace, administrator review, AI-assisted checks and organization submissions without exposing private technical or user data.", section: "content" };
  }
  if (path === "mobile-app") {
    return { title: "RAHGO mobile application", kicker: "Android and iOS · Expo", description: "The React Native and Expo app source is in the repository and its Android and iOS exports are covered by CI. It uses the shared RAHGO API.", notice: "Store distribution, device signing, the production API URL and push-notification credentials still need production setup.", section: "content" };
  }
  if (path === "newsletter/confirm") return { title: "Confirm your newsletter subscription", kicker: "Email preferences", description: "Confirm your RAHGO newsletter subscription using the one-time email token.", section: "content" };
  if (path === "newsletter/unsubscribe") return { title: "Unsubscribe from RAHGO emails", kicker: "Email preferences", description: "Confirm that you want to stop receiving RAHGO newsletter emails.", section: "content" };
  if (slug[0] === "countries" && slug[1]) {
    const country = titleCase(slug[1]);
    return { title: country + " opportunities and study destinations", kicker: "Country discovery", description: "Explore official university profiles, admissions, scholarships and jobs for " + country + ". Records appear only after provider evidence and review.", section: "category" };
  }
  if (slug[0] === "fields" && slug[1]) {
    const field = titleCase(slug[1]);
    return { title: field + " opportunities", kicker: "Study and career fields", description: "Explore opportunities by academic subject, professional field and eligibility.", notice: "No connected field or opportunity records are available yet.", section: "category" };
  }
  if (slug[0] === "opportunity" && slug[1]) {
    return { title: "Opportunity details", kicker: "Published opportunity record", description: "Review eligibility, funding, application dates, official provider information and source evidence.", section: "content" };
  }
  if (slug[0] === "universities" && slug[1]) {
    return { title: titleCase(slug[1]) + " university profile", kicker: "University directory", description: "Review the official university website, admissions portal and published study programmes. Tuition and admission requirements are shown only when verified from an official source.", section: "category" };
  }
  if (slug[0] === "organizations" && slug[1]) {
    return { title: titleCase(slug[1]), kicker: "Organization profile", description: "Organization profiles will display provider information and approved public opportunities.", notice: "No verified organization record is connected to this URL yet.", section: "organization" };
  }
  if (slug[0] === "guides" && slug[1]) {
    return { title: titleCase(slug.slice(1).join("-")), kicker: "Career and application guide", description: "A guide page route is available for practical application advice and source-checking information.", section: "content" };
  }
  if (slug[0] === "admin") {
    return { title: "Administration portal", kicker: "Restricted access", description: "The RAHGO admin portal uses separate administrator authentication, MFA and server-side role permissions.", notice: "Admin screens require the FastAPI backend and a provisioned Super Admin account. If the service is not connected, administrative data will not load.", section: "admin" };
  }
  if (slug[0] === "organization") {
    const section = slug.slice(1).join("-");
    const pages: Record<string, RouteInfo> = {
      register: { title: "Organization registration", kicker: "Partner onboarding", description: "Create an organization profile and submit it for identity and domain verification.", section: "organization" },
      login: { title: "Organization login", kicker: "Partner portal", description: "Sign in to manage verified organization details and opportunity submissions.", section: "auth" },
      dashboard: { title: "Organization dashboard", kicker: "Partner workspace", description: "Manage the organization profile, team, listings, renewals, billing and analytics.", section: "organization" },
      opportunities: { title: "Organization listings", kicker: "Partner workspace", description: "Submit, update and monitor opportunity listings through administrator review.", section: "organization" },
      billing: { title: "Organization billing", kicker: "Partner workspace", description: "Review packages, invoices and listing services when billing is configured.", section: "organization" }
    };
    return pages[section] || { title: "Organization portal", kicker: "Partner workspace", description: "Organization verification, team access and opportunity submissions.", section: "organization" };
  }
  if (slug[0] === "dashboard") {
    const section = slug.slice(1).join("-");
    return { ...(staticPages[section] || staticPages.dashboard), section: "account" };
  }
  if (slug[0] === "user") {
    const section = slug.slice(1).join("-");
    return staticPages[section] || staticPages.dashboard;
  }
  if (categoryNames[path]) {
    const name = categoryNames[path];
    return { title: name, kicker: "Opportunity category", description: "Browse " + name.toLowerCase() + " from original providers. Public listings appear only after source checks and administrator approval.", section: "category" };
  }
  return staticPages[path] || null;
}

function FlowDiagram() {
  const parts = [
    { title: "Public website", description: "Visitors discover and read approved opportunities.", icon: Search },
    { title: "User workspace", description: "Registered users save listings and track applications.", icon: ClipboardCheck },
    { title: "Admin system", description: "Authorized staff review evidence and approve publication.", icon: ShieldCheck },
    { title: "AI assistance", description: "AI prepares drafts and checks; it cannot publish new listings.", icon: FileSearch },
    { title: "Organization portal", description: "Providers submit opportunities for administrator review.", icon: Building2 }
  ];
  return (
    <>
      <div className="route-flow">
        <span>External sources and organization submissions</span><ArrowRight size={17} />
        <span>AI and data checks</span><ArrowRight size={17} />
        <span>Administrator review</span><ArrowRight size={17} />
        <span>Approved public opportunity</span>
      </div>
      <div className="route-grid">
        {parts.map((part) => {
          const Icon = part.icon;
          return <article className="route-card" key={part.title}><span className="route-card-icon"><Icon size={20} /></span><h3>{part.title}</h3><p>{part.description}</p></article>;
        })}
      </div>
    </>
  );
}

export default async function RoutedPage({
  params,
  searchParams
}: {
  params: Promise<{ slug: string[] }>;
  searchParams?: Promise<{ token?: string | string[]; q?: string | string[]; category?: string | string[]; country?: string | string[]; level?: string | string[]; funding?: string | string[]; deadline?: string | string[]; paid?: string | string[]; visa_sponsorship?: string | string[]; free_application?: string | string[]; paid_application?: string | string[]; no_ielts?: string | string[]; no_entrance_exam?: string | string[]; english_taught?: string | string[]; tuition_free?: string | string[]; low_tuition_max?: string | string[]; low_tuition_currency?: string | string[]; closing_soon_days?: string | string[]; sort?: string | string[] }>;
}) {
  const { slug } = await params;
  const path = slug.join("/");
  const usesProgrammeFeed = ["university-admissions", "admissions"].includes(path);
  const isRemoteOnlyCategory = ["remote-jobs", "remote-internships"].includes(path);
  const isFieldSpecificCategory = slug[0] === "fields";
  const info = resolveRoute(slug);
  if (!info) notFound();

  const queryValues = searchParams ? await searchParams : {};
  const readParam = (value?: string | string[]) => Array.isArray(value) ? value[0] || "" : value || "";
  const query = readParam(queryValues.q);
  const selectedSearchCategory = readParam(queryValues.category);
  const filters = {
    country: readParam(queryValues.country),
    level: readParam(queryValues.level),
    funding: readParam(queryValues.funding),
    deadline: readParam(queryValues.deadline),
    paid: readParam(queryValues.paid),
    visa: readParam(queryValues.visa_sponsorship),
    freeApplication: readParam(queryValues.free_application),
    paidApplication: readParam(queryValues.paid_application),
    noIelts: readParam(queryValues.no_ielts),
    noEntranceExam: readParam(queryValues.no_entrance_exam),
    englishTaught: readParam(queryValues.english_taught),
    tuitionFree: readParam(queryValues.tuition_free),
    lowTuition: readParam(queryValues.low_tuition_max),
    lowTuitionCurrency: readParam(queryValues.low_tuition_currency),
    closingSoon: readParam(queryValues.closing_soon_days),
    sort: readParam(queryValues.sort) || "relevance"
  };
  const hasActiveFilters = Boolean(filters.country || filters.level || filters.funding || filters.deadline || filters.paid || filters.visa || filters.freeApplication || filters.paidApplication || filters.noIelts || filters.noEntranceExam || filters.englishTaught || filters.tuitionFree || filters.lowTuition || filters.closingSoon || query);
  const moduleConfig = opportunityModules.find((module) => module.slug === path);
  const simpleKinds: Record<string, string> = { jobs: "job", "remote-jobs": "job", internships: "internship" };
  const moduleKind = moduleConfig?.kind || simpleKinds[path];
  const slugify = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const selectedCountry = slug[0] === "countries" && slug[1] ? studyDestinations.find((country) => slugify(country.name) === slug[1]) : undefined;
  const opportunityParams = new URLSearchParams();
  if (query) opportunityParams.set("q", query);
  if (path === "search" && selectedSearchCategory && selectedSearchCategory !== "all") {
    const searchCategoryKinds: Record<string, string> = {
      scholarships: "scholarship", jobs: "job", internships: "internship",
      fellowships: "fellowship", grants: "grant", courses: "course"
    };
    const selectedKind = searchCategoryKinds[selectedSearchCategory];
    if (selectedKind) opportunityParams.set("kind", selectedKind);
  }
  if (moduleKind && path !== "universities" && path !== "university-admissions" && path !== "countries") opportunityParams.set("kind", moduleKind);
  if (path === "pakistan-jobs" || path === "pakistan-internships") opportunityParams.set("country", "PK");
  if (path === "international-jobs" || path === "international-internships") opportunityParams.set("exclude_country", "PK");
  if (selectedCountry) opportunityParams.set("country", selectedCountry.code);
  else if (filters.country && /^[A-Za-z]{2}$/.test(filters.country)) opportunityParams.set("country", filters.country.toUpperCase());
  if (filters.deadline === "open") opportunityParams.set("open_now", "true");
  if (filters.deadline === "closing-soon") opportunityParams.set("closing_soon_days", "30");
  if (filters.closingSoon) opportunityParams.set("closing_soon_days", filters.closingSoon);

  // Keep category pages scoped to their actual record type. The API remains the
  // source of truth; these parameters do not create or fabricate listings.
  const categoryKindByPath: Record<string, string> = {
    jobs: "job", "remote-jobs": "job", "pakistan-jobs": "job",
    "jobs/pakistan": "job", "international-jobs": "job", "jobs/international": "job",
    internships: "internship", "pakistan-internships": "internship",
    "internships/pakistan": "internship", "international-internships": "internship",
    "internships/international": "internship", "remote-internships": "internship",
    scholarships: "scholarship", fellowships: "fellowship", grants: "grant",
    research: "research", competitions: "competition", conferences: "conference",
    events: "conference", volunteering: "volunteering", courses: "course",
    "exchange-programmes": "exchange", "other-opportunities": "other",
    apprenticeships: "other", "startup-funding": "grant", awards: "competition",
    "youth-exchange": "exchange", teaching: "job", creative: "other", sports: "other"
  };
  const categoryKind = categoryKindByPath[path] || opportunityModules.find(module => module.slug === path)?.kind;
  const supportedCatalogueKinds = new Set(["scholarship", "internship", "job", "fellowship", "grant", "research", "admission", "course", "competition", "conference", "other"]);
  const unsupportedCatalogueCategory = isRemoteOnlyCategory || isFieldSpecificCategory || Boolean(categoryKind && (!supportedCatalogueKinds.has(categoryKind) || ["volunteering", "exchange"].includes(categoryKind))) || ["apprenticeships", "creative", "sports"].includes(path);
  if (categoryKind) opportunityParams.set("kind", categoryKind);

  if (["pakistan-jobs", "jobs/pakistan", "pakistan-internships", "internships/pakistan"].includes(path)) {
    opportunityParams.set("country", "PK");
  }
  if (["international-jobs", "jobs/international", "international-internships", "internships/international"].includes(path)) {
    opportunityParams.set("exclude_country", "PK");
  }
  const feedEndpoint = "/api/v1/opportunities?" + opportunityParams.toString();
  const directoryParams = new URLSearchParams();
  if (filters.country && /^[A-Za-z]{2}$/.test(filters.country)) directoryParams.set("country", filters.country.toUpperCase());
  if (query) directoryParams.set("q", query);
  const universityEndpoint = "/api/v1/universities" + (directoryParams.size ? "?" + directoryParams.toString() : "");
  const programmeParams = new URLSearchParams();
  if (query) programmeParams.set("q", query);
  if (selectedCountry) programmeParams.set("country", selectedCountry.code);
  else if (filters.country && /^[A-Za-z]{2}$/.test(filters.country)) programmeParams.set("country", filters.country.toUpperCase());
  if (filters.level) programmeParams.set("degree_level", filters.level);
  if (filters.freeApplication) programmeParams.set("free_application", "true");
  if (filters.paidApplication) programmeParams.set("paid_application", "true");
  if (filters.tuitionFree) programmeParams.set("tuition_free", "true");
  if (filters.noIelts) programmeParams.set("no_ielts", "true");
  if (filters.noEntranceExam) programmeParams.set("no_entrance_exam", "true");
  if (filters.englishTaught) programmeParams.set("english_taught", "true");
  if (filters.lowTuition) programmeParams.set("low_tuition_max", filters.lowTuition);
  if (filters.lowTuitionCurrency) programmeParams.set("low_tuition_currency", filters.lowTuitionCurrency);
  const programmeEndpoint = "/api/v1/programmes" + (programmeParams.size ? "?" + programmeParams.toString() : "");
  const categoryCards: Card[] = Object.entries(categoryNames).filter(([key]) => key !== "events").map(([key, name]) => ({
    title: name, description: "Browse the " + name.toLowerCase() + " category.", href: "/" + key
  }));
  const accountCards: Card[] = [
    { title: "Saved opportunities", description: "Private bookmarks and follow-up notes.", href: "/dashboard/saved" },
    { title: "Application tracker", description: "Track progress, notes, documents and final outcomes.", href: "/dashboard/applications" },
    { title: "Calendar", description: "Deadlines, tasks and interview reminders.", href: "/dashboard/calendar" },
    { title: "Documents", description: "Private CV, cover letter and certificate storage.", href: "/dashboard/documents" },
    { title: "Profile and preferences", description: "Education, experience, language and discovery preferences.", href: "/dashboard/profile" },
    { title: "Settings", description: "Security, sessions, privacy and language.", href: "/dashboard/settings" }
  ];
  const adminCards: Card[] = [
    { title: "Opportunity review", description: "Manual source and listing review before publication." },
    { title: "Source governance", description: "Approved source methods, permission notes and collection status." },
    { title: "User and organization access", description: "Role-based access and organization verification." },
    { title: "System oversight", description: "Security events, audit history, backups and service health." }
  ];
  const organizationCards: Card[] = [
    { title: "Organization profile", description: "Name, domain, description, country and verification status." },
    { title: "Team access", description: "Team members and organization roles." },
    { title: "Opportunity submissions", description: "Submissions enter administrator review before publication." },
    { title: "Listing management", description: "Track listing status, corrections and renewals." }
  ];
  const cards = info.section === "admin" ? adminCards
    : info.section === "account" ? accountCards
    : info.section === "organization" ? organizationCards
    : info.section === "category" ? categoryCards
    : info.section === "auth" ? [
      { title: "Verified email", description: "Account activation follows successful email verification." },
      { title: "Secure sessions", description: "Session expiry, rate limiting and optional multi-factor authentication." },
      { title: "Account recovery", description: "Time-limited password recovery and verification flows." }
    ]
    : [];

  return (
    <div className="route-page">
      <a className="skip-link" href="#route-main">Skip to content</a>
      <SiteHeader />
      <main id="route-main" className="route-main">
        <section className="route-hero">
          <div className="container">
            <div className="route-kicker">{info.kicker}</div>
            <h1>{path === "search" && query ? "Search: " + query : info.title}</h1>
            <p>{info.description}</p>
            <div className="route-actions">
              <Link href="/explore" className="primary-button">Explore categories <ArrowRight size={16} /></Link>
              <Link href="/how-it-works" className="secondary-button">How it works</Link>
            </div>
          </div>
        </section>

        <div className="container route-content">
          {info.notice && <div className="route-alert"><strong>Current status</strong>{info.notice}</div>}

          {(path === "platform-architecture" || path === "architecture") && (
            <section className="route-section">
              <div className="route-section-head"><h2>One connected platform</h2><p>These five parts share one opportunity and permission model. Public pages do not expose private records or internal technical details.</p></div>
              <FlowDiagram />
            </section>
          )}


          {path === "countries" && (
            <section className="route-section">
              <div className="route-section-head"><h2>Browse study destinations</h2><p>{studyDestinations.length} country reference entries are available in this starter directory. Active universities and opportunities will be loaded from the database after source review and approval.</p></div>
              <div className="country-region-grid">
                {["Europe","Asia","North America","South America","Africa","Oceania"].map((region) => (
                  <article className="country-region-card" key={region}>
                    <h3>{region}</h3>
                    <div className="country-region-links">
                      {studyDestinations.filter((country) => country.region === region).map((country) => (
                        <Link key={country.code} href={"/countries/" + country.name.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"")}>
                          {country.name}<span>{country.code}</span>
                        </Link>
                      ))}
                    </div>
                  </article>
                ))}
              </div>
            </section>
          )}


          {slug[0] === "opportunity" && slug[1] && (
            <section className="route-section"><OpportunityDetailFeed slug={slug[1]} /></section>
          )}

          {slug[0] === "universities" && slug[1] && (
            <section className="route-section">
              <UniversityDetailFeed slug={slug[1]} />
            </section>
          )}

          {slug[0] === "countries" && slug[1] && selectedCountry && (
            <section className="route-section">
              <CountryInfoFeed countryCode={selectedCountry.code} />
              <div className="route-section-head"><h2>Universities in {selectedCountry.name}</h2><p>University profiles are loaded from the central directory. Only records entered with official provider evidence can appear.</p></div>
              <UniversityDirectoryFeed endpoint={"/api/v1/universities?country=" + selectedCountry.code} />
              <div className="route-section-head"><h2>Published opportunities in {selectedCountry.name}</h2><p>Scholarships, admissions, jobs and other published records linked to this destination.</p></div>
              <OpportunityFeed endpoint={"/api/v1/opportunities?country=" + selectedCountry.code} label={selectedCountry.name.toLowerCase() + " opportunities"} />
            </section>
          )}

          {path === "mobile-app" && (
            <section className="route-section">
              <div className="route-section-head"><h2>Planned mobile experience</h2><p>Android and iOS will use the same account, opportunity and permission rules as the website.</p></div>
              <div className="route-grid">{["Home and search", "Categories and opportunity details", "Saved opportunities and applications", "Calendar and reminders", "Private documents and notifications", "Profile, settings and AI assistance"].map((item) => <article className="route-card" key={item}><h3>{item}</h3><p>Planned mobile screen group.</p></article>)}</div>
            </section>
          )}

          {path === "how-it-works" && (
            <section className="route-section">
              <div className="route-section-head"><h2>The visitor journey</h2><p>Public browsing stays open. Registration is reserved for personalized workspace features.</p></div>
              <div className="route-flow"><span>Homepage</span><ArrowRight size={17} /><span>Search or categories</span><ArrowRight size={17} /><span>Opportunity details</span><ArrowRight size={17} /><span>Official provider application</span></div>
            </section>
          )}

          {path === "search" && (
            <section className="route-section">
              <form className="route-search" action="/search" method="get"><Search size={18} /><label className="visually-hidden" htmlFor="route-search-input">Search opportunities</label><input id="route-search-input" name="q" defaultValue={query || ""} placeholder="Search categories, countries and fields..." /><button type="submit">Search</button></form>
              <div className="empty-opportunity"><span className="empty-icon"><FileSearch size={22} /></span><div><h3>No live search results yet</h3><p>{query ? "The requested search cannot return live records because the opportunity database and search index are not connected." : "The search interface is ready for the future approved opportunity index. No placeholder listings are shown."}</p><span className="status-note">Search backend not connected</span></div></div>
            </section>
          )}

          {info.section === "category" && (
            <section className="route-section">
              {(Boolean(categoryNames[path]) || slug[0] === "countries" || slug[0] === "fields") && (
                <>
                  <div className="route-section-head">
                    <h2>Find the right opportunity</h2>
                    <p>Use the filters to describe what you are looking for. These choices are kept in the page URL so they can be connected to the live search service without changing the visitor journey.</p>
                  </div>
                  <form className="filter-panel" action={"/" + path} method="get">
                    <div className="filter-fields">
                      <label className="filter-field">
                        <span>Keywords</span>
                        <input name="q" type="search" defaultValue={query} placeholder="Role, programme or subject" />
                      </label>
                      <label className="filter-field">
                        <span>Country</span>
                        <select name="country" defaultValue={filters.country}>
                          <option value="">Any country</option>
                          {studyDestinations.map((country) => <option key={country.code} value={country.code}>{country.name}</option>)}
                        </select>
                      </label>
                      <label className="filter-field">
                        <span>Education level</span>
                        <select name="level" defaultValue={filters.level} disabled={!usesProgrammeFeed}>
                          <option value="">Any level</option>
                          <option value="School">School</option>
                          <option value="Intermediate">Intermediate</option>
                          <option value="Diploma">Diploma</option>
                          <option value="Associate Degree">Associate Degree</option>
                          <option value="Bachelor">Bachelor's</option>
                          <option value="Master">Master's</option>
                          <option value="MPhil">MPhil</option>
                          <option value="PhD">PhD</option>
                          <option value="Postdoctoral">Postdoctoral</option>
                        </select>
                      </label>
                      <label className="filter-field">
                        <span>Funding</span>
                        <select name="funding" defaultValue={filters.funding} disabled>
                          <option value="">Any funding</option>
                          <option value="Fully Funded">Fully funded</option>
                          <option value="Partially Funded">Partially funded</option>
                          <option value="Tuition Fee Waiver">Tuition fee waiver</option>
                          <option value="Monthly Stipend">Monthly stipend</option>
                          <option value="Self-Funded">Self-funded</option>
                        </select>
                      </label>
                      <label className="filter-field">
                        <span>Deadline</span>
                        <select name="deadline" defaultValue={filters.deadline} disabled={usesProgrammeFeed}>
                          <option value="">Any deadline</option>
                          <option value="open">Open now</option>
                          <option value="closing-soon">Closing soon</option>
                          <option value="rolling" disabled>Rolling applications (not available)</option>
                        </select>
                      </label>
                      <label className="filter-field">
                        <span>Paid opportunity</span>
                        <select name="paid" defaultValue={filters.paid} disabled><option value="">Any</option><option value="yes">Paid</option><option value="no">Unpaid</option></select>
                      </label>
                      <label className="filter-field">
                        <span>Visa sponsorship</span>
                        <select name="visa_sponsorship" defaultValue={filters.visa} disabled><option value="">Any</option><option value="yes">Confirmed yes</option><option value="no">Confirmed no</option></select>
                      </label>
                      <label className="filter-field">
                        <span>Application fee</span>
                        <select name="free_application" defaultValue={filters.freeApplication} disabled={!usesProgrammeFeed}><option value="">Any</option><option value="true">Free application fee</option></select>
                      </label>
                      <label className="filter-field">
                        <span>Paid application fee</span>
                        <select name="paid_application" defaultValue={filters.paidApplication} disabled={!usesProgrammeFeed}><option value="">Any</option><option value="true">Paid application fee</option></select>
                      </label>
                      <label className="filter-field">
                        <span>No IELTS</span>
                        <select name="no_ielts" defaultValue={filters.noIelts} disabled={!usesProgrammeFeed}><option value="">Any</option><option value="true">No IELTS (officially confirmed)</option></select>
                      </label>
                      <label className="filter-field">
                        <span>No entrance exam</span>
                        <select name="no_entrance_exam" defaultValue={filters.noEntranceExam} disabled={!usesProgrammeFeed}><option value="">Any</option><option value="true">No exam (officially confirmed)</option></select>
                      </label>
                      <label className="filter-field">
                        <span>English taught</span>
                        <select name="english_taught" defaultValue={filters.englishTaught} disabled={!usesProgrammeFeed}><option value="">Any</option><option value="true">English-taught</option></select>
                      </label>
                      <label className="filter-field">
                        <span>Tuition-free</span>
                        <select name="tuition_free" defaultValue={filters.tuitionFree} disabled={!usesProgrammeFeed}><option value="">Any</option><option value="true">Tuition-free (confirmed)</option></select>
                      </label>
                      <label className="filter-field">
                        <span>Maximum annual tuition</span>
                        <input name="low_tuition_max" type="number" min="0" step="0.01" defaultValue={filters.lowTuition} placeholder="Any amount" disabled={!usesProgrammeFeed} />
                      </label>
                      <label className="filter-field">
                        <span>Tuition currency</span>
                        <input name="low_tuition_currency" maxLength={3} defaultValue={filters.lowTuitionCurrency} placeholder="e.g. EUR" disabled={!usesProgrammeFeed} />
                      </label>
                      <label className="filter-field">
                        <span>Sort by</span>
                        <select name="sort" defaultValue={filters.sort} disabled>
                          <option value="relevance">Relevance</option>
                          <option value="deadline">Deadline</option>
                          <option value="newest">Recently added</option>
                        </select>
                      </label>
                    </div>
                    <div className="filter-actions">
                      <button type="submit" className="primary-button">Apply filters <ArrowRight size={15} /></button>
                      <Link className="secondary-filter-link" href={"/" + path}>Clear filters</Link>
                    </div>
                  </form>
                  {!usesProgrammeFeed && (
                    <p className="route-alert">For live opportunities, keyword, country and deadline filters are supported. Funding, salary, eligibility, remote-only and sorting filters stay disabled until those details are verified in the public catalogue.</p>
                  )}
                  {slug[0] === "countries" ? null : path === "universities" ? (
                    <UniversityDirectoryFeed endpoint={universityEndpoint} />
                  ) : ["university-admissions", "admissions"].includes(path) ? (
                    <ProgrammeFeed endpoint={programmeEndpoint} />
                  ) : unsupportedCatalogueCategory ? (
                    <div className="route-alert">This category cannot be filtered safely from the current verified catalogue yet. No unverified or guessed listings are shown.</div>
                  ) : (
                    <OpportunityFeed endpoint={feedEndpoint} label={info.title.toLowerCase()} />
                  )}
                </>
              )}
              <div className="route-section-head category-browse-head"><h2>Browse categories</h2><p>Choose another category to continue exploring.</p></div>
              <div className="route-grid">{cards.map((card) => <article className="route-card" key={card.href}><h3>{card.title}</h3><p>{card.description}</p><Link className="card-link" href={card.href || "/explore"}>Open category <ArrowRight size={14} /></Link></article>)}</div>
            </section>
          )}

          {info.section === "admin" && (
            <section className="route-section">
              <div className="route-section-head"><h2>Protected administration is not active</h2><p>Administrative functions must not be enabled until separate backend authentication, MFA, role permissions and audit logging are implemented and tested.</p></div>
              <div className="route-grid">{cards.map((card) => <article className="route-card" key={card.title}><h3>{card.title}</h3><p>{card.description}</p></article>)}</div>
            </section>
          )}

          {info.section === "account" && (
            <section className="route-section">
              <div className="route-section-head"><h2>Personal workspace</h2><p>Application states will follow Saved, Preparing, Ready to apply, Applied, Assessment, Interview, Accepted, Rejected and Withdrawn.</p></div>
              <div className="route-grid">{cards.map((card) => <article className="route-card" key={card.title}><h3>{card.title}</h3><p>{card.description}</p>{card.href && <Link className="card-link" href={card.href}>Open section <ArrowRight size={14} /></Link>}</article>)}</div>
              <div className="route-alert"><strong>Private workspace status</strong>Authentication, secure database records and private file storage must be connected before personal data can be displayed or changed.</div>
            </section>
          )}

          {info.section === "organization" && (
            <section className="route-section">
              {path === "organization/register" ? (
                <OrganizationWorkspace mode="register" />
              ) : path === "organization/dashboard" ? (
                <OrganizationWorkspace mode="dashboard" />
              ) : path === "organization/opportunities" || path === "submit-opportunity" ? (
                <OrganizationWorkspace mode="opportunities" />
              ) : path === "organizations" ? (
                <>
                  <div className="route-section-head"><h2>Organization portal</h2><p>Register your organization, verify its official domain and submit listings for review. Approved records are published only by RAHGO administrators.</p></div>
                  <div className="route-actions"><Link className="primary-button" href="/organization/register">Register organization <ArrowRight size={15}/></Link><Link className="secondary-button" href="/organization/login">Organization login</Link><Link className="secondary-button" href="/organization/dashboard">Organization dashboard</Link></div>
                  <div className="route-flow"><span>Register</span><ArrowRight size={17}/><span>Domain review</span><ArrowRight size={17}/><span>Submit listing</span><ArrowRight size={17}/><span>Admin review</span><ArrowRight size={17}/><span>Published listing</span></div>
                </>
              ) : (
                <>
                  <div className="route-section-head"><h2>Organization journey</h2><p>Every submission is associated with an organization account and reviewed before public publication.</p></div>
                  <OrganizationWorkspace mode="dashboard" />
                </>
              )}
            </section>
          )}

          {info.section === "auth" && (
            <section className="route-section">
              <div className="auth-layout">
                <div className="auth-form-card">
                  <AuthForms
                    mode={(slug[0] === "organization" ? "login" : slug[0]) as "register" | "login" | "forgot-password" | "verify-email" | "reset-password"}
                    verificationToken={readParam(queryValues.token)}
                    redirectTo={slug[0] === "organization" ? "/organization/dashboard" : "/dashboard"}
                  />
                </div>
                <aside className="auth-info-card">
                  <h3>What your RAHGO account provides</h3>
                  <ul className="route-list">{cards.map((card) => <li key={card.title}><strong>{card.title}:</strong> {card.description}</li>)}</ul>
                  <p className="auth-privacy-note">Your profile, application records and uploaded documents must remain private and accessible only to your signed-in account. RAHGO never submits applications on your behalf.</p>
                </aside>
              </div>
            </section>
          )}

          {(path === "contact" || path === "help") && <section className="route-section"><SupportContactPanel /></section>}
          {path === "payment-methods" && <section className="route-section"><PaymentMethodsPanel /></section>}

          {path === "newsletter/confirm" && <section className="route-section"><NewsletterTokenAction mode="confirm" token={readParam(queryValues.token)} /></section>}
          {path === "newsletter/unsubscribe" && <section className="route-section"><NewsletterTokenAction mode="unsubscribe" token={readParam(queryValues.token)} /></section>}

          {info.section === "content" && path !== "newsletter/confirm" && path !== "newsletter/unsubscribe" && path !== "payment-methods" && (
            <section className="route-section"><CmsPageFeed slug={path} title={info.title} summary={info.description} isPolicy={["privacy","terms","cookies","refund-policy","verification-policy","advertising-policy"].includes(path)}/></section>
          )}

          {info.section === "content" && !info.notice && (
            <section className="route-section">
              <div className="route-section-head"><h2>Explore the platform</h2><p>Use these links to continue through the public discovery experience.</p></div>
              <div className="route-actions"><Link className="route-pill" href="/explore">Explore</Link><Link className="route-pill" href="/jobs">Jobs</Link><Link className="route-pill" href="/scholarships">Scholarships</Link><Link className="route-pill" href="/guides">Guides</Link><Link className="route-pill" href="/organizations">Organizations</Link></div>
            </section>
          )}

          <section className="route-section related-section">
            <div className="route-section-head"><h2>Continue with RAHGO</h2><p>Useful next steps in the same visitor journey.</p></div>
            <div className="route-actions"><Link className="route-pill" href="/explore">Explore opportunities</Link><Link className="route-pill" href="/how-it-works">How it works</Link><Link className="route-pill" href="/organizations">For organizations</Link><Link className="route-pill" href="/help">Help centre</Link></div>
          </section>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}

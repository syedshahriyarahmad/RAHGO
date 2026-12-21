"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  ArrowRight, ArrowUpRight, Search, GraduationCap, BriefcaseBusiness,
  Lightbulb, HandCoins, FlaskConical, Trophy, HeartHandshake, Globe2,
  CalendarDays, BookOpen, Users, ShieldCheck, MapPin, Rocket, Building2,
  CheckCircle2, FileSearch, Clock3, ClipboardCheck
} from "lucide-react";
import type { ElementType } from "react";
import { SiteFooter, SiteHeader } from "@/components/site-shell";

type Category = {
  name: string;
  description: string;
  icon: ElementType;
  slug: string;
};

const categories: Category[] = [
  { name: "Jobs", description: "Local, international and remote career opportunities.", icon: BriefcaseBusiness, slug: "jobs" },
  { name: "Remote jobs", description: "Work-from-anywhere roles and distributed teams.", icon: Globe2, slug: "remote-jobs" },
  { name: "Scholarships", description: "Study funding, tuition support and academic awards.", icon: GraduationCap, slug: "scholarships" },
  { name: "Internships", description: "Practical experience and early-career pathways.", icon: Lightbulb, slug: "internships" },
  { name: "Fellowships", description: "Leadership, academic and professional programmes.", icon: Users, slug: "fellowships" },
  { name: "Research", description: "Research positions, calls and academic projects.", icon: FlaskConical, slug: "research" },
  { name: "Grants", description: "Funding for research, projects and organizations.", icon: HandCoins, slug: "grants" },
  { name: "Competitions", description: "Challenges, awards, prizes and contests.", icon: Trophy, slug: "competitions" },
  { name: "Conferences", description: "Conferences, workshops and professional events.", icon: CalendarDays, slug: "conferences" },
  { name: "Volunteering", description: "Community projects and ways to contribute.", icon: HeartHandshake, slug: "volunteering" },
  { name: "Courses", description: "Online learning and professional certifications.", icon: BookOpen, slug: "courses" },
  { name: "Apprenticeships", description: "Learn while gaining hands-on work experience.", icon: Users, slug: "apprenticeships" },
  { name: "Startup funding", description: "Incubators, accelerators and startup support.", icon: Rocket, slug: "startup-funding" },
  { name: "Awards", description: "Recognition programmes, prizes and distinctions.", icon: Trophy, slug: "awards" },
  { name: "Youth exchange", description: "International exchange and youth programmes.", icon: Globe2, slug: "youth-exchange" },
  { name: "Teaching", description: "Teaching, academic and education roles.", icon: BookOpen, slug: "teaching" },
  { name: "Creative", description: "Creative, cultural and design opportunities.", icon: Lightbulb, slug: "creative" },
  { name: "Sports", description: "Sports programmes, grants and development routes.", icon: CheckCircle2, slug: "sports" }
];

const quickSearches = ["Scholarships", "Jobs", "Internships", "Remote jobs", "Grants"];
const countries = [
  { name: "Pakistan", slug: "pakistan" },
  { name: "Germany", slug: "germany" },
  { name: "Canada", slug: "canada" },
  { name: "United Kingdom", slug: "united-kingdom" },
  { name: "United States", slug: "united-states" },
  { name: "Australia", slug: "australia" }
];
const fields = [
  { name: "Computer science", slug: "computer-science" },
  { name: "Cybersecurity", slug: "cybersecurity" },
  { name: "Engineering", slug: "engineering" },
  { name: "Medicine", slug: "medicine" },
  { name: "Business", slug: "business" },
  { name: "Social sciences", slug: "social-sciences" }
];

function CategoryCard({ item }: { item: Category }) {
  const Icon = item.icon;
  return (
    <Link className="category-card" href={"/" + item.slug}>
      <span className="category-icon"><Icon size={22} strokeWidth={1.8} /></span>
      <span className="category-card-copy">
        <strong>{item.name}</strong>
        <span>{item.description}</span>
      </span>
      <ArrowUpRight className="card-arrow" size={17} aria-hidden="true" />
    </Link>
  );
}

function EmptyOpportunityPanel({ title, description }: { title: string; description: string }) {
  return (
    <div className="empty-opportunity">
      <span className="empty-icon"><FileSearch size={23} /></span>
      <div>
        <h3>{title}</h3>
        <p>{description}</p>
        <span className="status-note">Opportunity database not connected</span>
      </div>
    </div>
  );
}

export default function HomePage() {
  const [query, setQuery] = useState("");
  const filteredCategories = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    if (!normalized) return categories;
    return categories.filter((item) =>
      (item.name + " " + item.description).toLowerCase().includes(normalized)
    );
  }, [query]);

  return (
    <>
      <a className="skip-link" href="#main-content">Skip to content</a>
      <SiteHeader />

      <main id="main-content">
        <section className="hero-section">
          <div className="container hero-layout">
            <div className="hero-copy">
              <span className="eyebrow"><span className="eyebrow-dot" /> GLOBAL OPPORTUNITY DISCOVERY</span>
              <h1>Find opportunities<br /><span>that move you forward.</span></h1>
              <p className="hero-description">
                Search scholarships, jobs, internships, research, funding and more. Understand the requirements, then continue to the original provider.
              </p>

              <form className="hero-search" action="/search" method="get">
                <Search size={20} aria-hidden="true" />
                <label className="visually-hidden" htmlFor="opportunity-search">Search opportunities</label>
                <input
                  id="opportunity-search"
                  name="q"
                  type="search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Scholarships, jobs, country, subject..."
                  autoComplete="off"
                />
                <button type="submit">Search <ArrowRight size={17} /></button>
              </form>

              <div className="quick-searches" aria-label="Popular searches">
                <span>Popular:</span>
                {quickSearches.map((item) => (
                  <Link key={item} href={"/" + item.toLowerCase().replaceAll(" ", "-")}>{item}</Link>
                ))}
              </div>
              <div className="hero-reassurance">
                <ShieldCheck size={16} /> Public opportunity discovery stays free. Applications continue through official providers.
              </div>
            </div>

            <div className="hero-visual" aria-label="RAHGO discovery process">
              <div className="visual-heading"><span>YOUR OPPORTUNITY JOURNEY</span><span className="visual-live-dot">●</span></div>
              <div className="visual-step">
                <span className="visual-step-icon"><Search size={18} /></span>
                <span><strong>Discover</strong><small>Search across opportunity categories</small></span>
                <span className="visual-step-number">01</span>
              </div>
              <div className="visual-connector" />
              <div className="visual-step">
                <span className="visual-step-icon teal"><ClipboardCheck size={18} /></span>
                <span><strong>Understand</strong><small>Review eligibility and original sources</small></span>
                <span className="visual-step-number">02</span>
              </div>
              <div className="visual-connector" />
              <div className="visual-step">
                <span className="visual-step-icon navy"><ArrowUpRight size={18} /></span>
                <span><strong>Apply officially</strong><small>Continue on the provider website</small></span>
                <span className="visual-step-number">03</span>
              </div>
              <div className="visual-footnote"><CheckCircle2 size={15} /> Transparent source-first discovery</div>
            </div>
          </div>
          <div className="hero-bottom">
            <div className="container hero-bottom-inner">
              <span>Scholarships</span><span>Careers</span><span>Research</span><span>Funding</span><span>Global programmes</span>
            </div>
          </div>
        </section>

        <section className="section categories-section" id="categories">
          <div className="container">
            <div className="section-heading">
              <div>
                <span className="section-kicker">EXPLORE POSSIBILITIES</span>
                <h2>One search. <span>Many directions.</span></h2>
                <p>Choose a category to see its dedicated discovery page.</p>
              </div>
              <Link className="text-link" href="/explore">Explore all categories <ArrowRight size={16} /></Link>
            </div>

            <div className="category-search">
              <Search size={17} />
              <label className="visually-hidden" htmlFor="category-filter">Filter categories</label>
              <input id="category-filter" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Filter categories on this page..." />
              {query && <button type="button" onClick={() => setQuery("")}>Clear</button>}
            </div>

            <div className="category-grid">
              {filteredCategories.map((item) => <CategoryCard key={item.slug} item={item} />)}
            </div>
            {filteredCategories.length === 0 && <p className="inline-empty">No category matched. Try another word.</p>}
          </div>
        </section>

        <section className="section opportunity-section" id="opportunities">
          <div className="container">
            <div className="section-heading">
              <div>
                <span className="section-kicker">PUBLIC OPPORTUNITY FEED</span>
                <h2>Latest opportunities <span>and deadlines.</span></h2>
                <p>Only approved listings with original sources should appear in this feed.</p>
              </div>
              <Link className="text-link" href="/explore">Browse discovery pages <ArrowRight size={16} /></Link>
            </div>
            <div className="empty-feed-grid">
              <EmptyOpportunityPanel
                title="Latest opportunities"
                description="There are no connected public opportunity records yet. This section will display real listings after the database and approval workflow are implemented."
              />
              <EmptyOpportunityPanel
                title="Closing soon"
                description="Deadline-based listings will appear here after date, timezone and source checks are connected. No deadlines are being invented for this preview."
              />
            </div>
          </div>
        </section>

        <section className="section browse-section" id="browse">
          <div className="container browse-grid">
            <div>
              <span className="section-kicker">DISCOVER BY PLACE</span>
              <h2>Explore by <span>country.</span></h2>
              <p>Country pages are prepared for location and nationality-based discovery. Live country records are not connected yet.</p>
              <div className="browse-links">
                {countries.map((item) => <Link key={item.slug} href={"/countries/" + item.slug}>{item.name}<ArrowUpRight size={14} /></Link>)}
              </div>
            </div>
            <div>
              <span className="section-kicker">DISCOVER BY SUBJECT</span>
              <h2>Explore by <span>field.</span></h2>
              <p>Explore planned subject pages, including academic disciplines and professional fields.</p>
              <div className="browse-links">
                {fields.map((item) => <Link key={item.slug} href={"/fields/" + item.slug}>{item.name}<ArrowUpRight size={14} /></Link>)}
              </div>
            </div>
          </div>
        </section>

        <section className="section how-section" id="how">
          <div className="container">
            <div className="section-heading centered">
              <div>
                <span className="section-kicker">A CLEAR JOURNEY</span>
                <h2>From search to <span>your next step.</span></h2>
                <p>Visitors can explore without an account. Sign in only when you need personal workspace features.</p>
              </div>
            </div>
            <div className="steps-grid">
              <article className="step-card">
                <span className="step-number">01</span><span className="step-icon"><Search size={21} /></span>
                <h3>Search and browse</h3><p>Find category, country and subject pages without registering.</p>
              </article>
              <article className="step-card">
                <span className="step-number">02</span><span className="step-icon teal"><FileSearch size={21} /></span>
                <h3>Review the details</h3><p>Check eligibility, funding, dates, documents and original-source evidence when available.</p>
              </article>
              <article className="step-card">
                <span className="step-number">03</span><span className="step-icon navy"><ArrowUpRight size={21} /></span>
                <h3>Apply with the provider</h3><p>Continue to the official organization or application portal. RAHGO does not submit applications for you.</p>
              </article>
            </div>
          </div>
        </section>

        <section className="section trust-section" id="trust">
          <div className="container trust-grid">
            <div>
              <span className="section-kicker">WHY RAHGO</span>
              <h2>Clarity before <span>you apply.</span></h2>
              <p>RAHGO is designed to organize opportunity information while keeping original providers and evidence visible.</p>
            </div>
            <div className="trust-list">
              <div><Globe2 size={19} /><span><strong>Original source first</strong><small>Keep the provider announcement and official application route visible.</small></span></div>
              <div><ClipboardCheck size={19} /><span><strong>Understand what was checked</strong><small>Verification should show individual checks, evidence and review dates.</small></span></div>
              <div><Clock3 size={19} /><span><strong>Clear deadlines</strong><small>Dates should include a timezone and a last-checked record.</small></span></div>
              <div><ShieldCheck size={19} /><span><strong>No false guarantees</strong><small>RAHGO cannot guarantee admission, employment, funding or selection.</small></span></div>
            </div>
          </div>
        </section>

        <section className="section ai-section">
          <div className="container ai-grid">
            <div>
              <span className="section-kicker">AI WITH HUMAN REVIEW</span>
              <h2>Automation supports quality. <span>People approve publication.</span></h2>
              <p>AI may discover, extract and check candidate information. Every new listing remains private until an authorized administrator reviews and approves it.</p>
            </div>
            <ol className="approval-flow">
              <li><span>01</span><div><strong>Discover and extract</strong><small>Use approved sources and retain evidence links.</small></div></li>
              <li><span>02</span><div><strong>Check and prepare</strong><small>Review eligibility, duplicates, source freshness and missing facts.</small></div></li>
              <li><span>03</span><div><strong>Administrator decision</strong><small>Approve, reject or request corrections. AI cannot bypass this gate.</small></div></li>
              <li><span>04</span><div><strong>Publish approved records</strong><small>Only approved public fields can appear in search and on the website.</small></div></li>
            </ol>
          </div>
        </section>

        <section className="section organization-section">
          <div className="container organization-panel">
            <div className="organization-icon"><Building2 size={27} /></div>
            <div>
              <span className="section-kicker">FOR UNIVERSITIES, EMPLOYERS AND PROVIDERS</span>
              <h2>Bring your opportunity to <span>the right audience.</span></h2>
              <p>Organization submissions will be reviewed before any listing is published. Verification is not available through payment or promotion.</p>
            </div>
            <Link className="primary-button" href="/organizations">For organizations <ArrowRight size={17} /></Link>
          </div>
        </section>

        <section className="section guides-section" id="guides">
          <div className="container">
            <div className="section-heading">
              <div>
                <span className="section-kicker">GUIDANCE FOR YOUR NEXT STEP</span>
                <h2>Prepare with <span>confidence.</span></h2>
                <p>Career and application guidance will sit alongside opportunity discovery.</p>
              </div>
              <Link className="text-link" href="/guides">View guides <ArrowRight size={16} /></Link>
            </div>
            <div className="guide-grid">
              <Link className="guide-card" href="/guides/application-preparation">
                <BookOpen size={22} /><small>APPLICATION GUIDE</small>
                <strong>Prepare a clear application</strong>
                <span>CVs, personal statements and application planning.</span>
              </Link>
              <Link className="guide-card" href="/guides/source-safety">
                <ShieldCheck size={22} /><small>SAFETY GUIDE</small>
                <strong>Check an opportunity source</strong>
                <span>Review official providers, suspicious fees and application links.</span>
              </Link>
              <Link className="guide-card" href="/guides/career-planning">
                <Rocket size={22} /><small>CAREER GUIDE</small>
                <strong>Plan your next move</strong>
                <span>Skills, early-career pathways and professional development.</span>
              </Link>
            </div>
          </div>
        </section>

        <section className="section closing-section">
          <div className="container closing-panel">
            <div>
              <span className="section-kicker">RAHGO · ONE SEARCH</span>
              <h2>A clearer way to <span>discover what is next.</span></h2>
              <p>Start with public discovery. Save and track applications after account services are enabled.</p>
            </div>
            <Link className="primary-button" href="/explore">Start exploring <ArrowRight size={17} /></Link>
          </div>
        </section>
      </main>

      <SiteFooter />
    </>
  );
}

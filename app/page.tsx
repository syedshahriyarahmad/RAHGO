"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type { ElementType } from "react";
import {
  ArrowRight, ArrowUpRight, Search, GraduationCap, BriefcaseBusiness,
  Laptop, FlaskConical, HandCoins, Users, BookOpen, Globe2, CalendarDays,
  ShieldCheck, ClipboardCheck, BookmarkCheck, BellRing, Building2, Compass,
  Clock3, Sparkles
} from "lucide-react";
import { SiteFooter, SiteHeader } from "@/components/site-shell";
import { HeroArtwork } from "@/components/hero-artwork";

type Category = {
  name: string;
  description: string;
  href: string;
  icon: ElementType;
  tone: "blue" | "teal" | "violet" | "gold";
};

const categories: Category[] = [
  { name: "Scholarships", description: "Study funding, tuition support and academic awards.", href: "/scholarships", icon: GraduationCap, tone: "blue" },
  { name: "Jobs", description: "Local and international roles from employers.", href: "/jobs", icon: BriefcaseBusiness, tone: "teal" },
  { name: "Internships", description: "Build experience and take your first career step.", href: "/internships", icon: Laptop, tone: "violet" },
  { name: "Remote jobs", description: "Explore flexible roles and distributed teams.", href: "/remote-jobs", icon: Globe2, tone: "blue" },
  { name: "Fellowships", description: "Leadership, academic and professional programmes.", href: "/fellowships", icon: Users, tone: "gold" },
  { name: "Research", description: "Research calls, projects and academic positions.", href: "/research", icon: FlaskConical, tone: "teal" },
  { name: "Grants", description: "Funding for ideas, research and community projects.", href: "/grants", icon: HandCoins, tone: "violet" },
  { name: "Courses", description: "Learning paths, training and certifications.", href: "/courses", icon: BookOpen, tone: "blue" }
];

const countries = [
  ["Pakistan", "pakistan"], ["Germany", "germany"], ["Canada", "canada"],
  ["United Kingdom", "united-kingdom"], ["United States", "united-states"], ["Australia", "australia"]
] as const;

const fields = [
  ["Technology", "computer-science"], ["Cybersecurity", "cybersecurity"],
  ["Engineering", "engineering"], ["Business", "business"],
  ["Medicine", "medicine"], ["Social sciences", "social-sciences"]
] as const;

const periods = [
  { label: "Closing in 7 days", value: "7-days", note: "Urgent deadlines" },
  { label: "Closing in 30 days", value: "30-days", note: "Plan your application" },
  { label: "Open year-round", value: "year-round", note: "Flexible timing" }
];

function CategoryTile({ item }: { item: Category }) {
  const Icon = item.icon;
  return (
    <Link href={item.href} className="home-category-tile">
      <span className={"home-category-icon " + item.tone}><Icon size={22} strokeWidth={1.8} /></span>
      <span className="home-category-copy">
        <strong>{item.name}</strong>
        <small>{item.description}</small>
      </span>
      <ArrowUpRight size={17} className="home-category-arrow" aria-hidden="true" />
    </Link>
  );
}

export default function HomePage() {
  const [query, setQuery] = useState("");
  const [categoryQuery, setCategoryQuery] = useState("");

  const filteredCategories = useMemo(() => {
    const normalized = categoryQuery.trim().toLowerCase();
    if (!normalized) return categories;
    return categories.filter((item) => (item.name + " " + item.description).toLowerCase().includes(normalized));
  }, [categoryQuery]);

  return (
    <>
      <a className="skip-link" href="#main-content">Skip to content</a>
      <SiteHeader />

      <main id="main-content" className="home-v2">
        <section className="home-v2-hero">
          <div className="home-ambient home-ambient-one" />
          <div className="home-ambient home-ambient-two" />
          <div className="container home-v2-hero-grid">
            <div className="home-v2-copy">
              <span className="home-v2-eyebrow"><span /> ONE SEARCH · GLOBAL OPPORTUNITIES</span>
              <h1>Your next opportunity <em>starts here.</em></h1>
              <p className="home-v2-lead">
                Discover scholarships, jobs, internships and more in one clear place. Understand the requirements, check the source and apply directly with the provider.
              </p>

              <form className="home-v2-search" action="/search" method="get">
                <Search size={21} aria-hidden="true" />
                <label className="visually-hidden" htmlFor="rahgo-home-search">Search opportunities</label>
                <input
                  id="rahgo-home-search"
                  name="q"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="What are you looking for?"
                  autoComplete="off"
                />
                <button type="submit">Search opportunities <ArrowRight size={17} /></button>
              </form>

              <div className="home-v2-popular">
                <span>Popular:</span>
                <Link href="/scholarships">Scholarships</Link>
                <Link href="/jobs">Jobs</Link>
                <Link href="/internships">Internships</Link>
                <Link href="/remote-jobs">Remote work</Link>
              </div>

              <div className="home-v2-promise">
                <span><ShieldCheck size={16} /> Free public discovery</span>
                <span><Globe2 size={16} /> Apply through official providers</span>
              </div>
            </div>

            <div className="home-v2-art-area" aria-label="Global opportunities illustration">
              <div className="home-art-orbit home-art-orbit-a" />
              <div className="home-art-orbit home-art-orbit-b" />
              <div className="home-art-glow" />
              <HeroArtwork />
              <div className="home-art-chip home-art-chip-study"><GraduationCap size={16} /><span>Study worldwide</span></div>
              <div className="home-art-chip home-art-chip-career"><BriefcaseBusiness size={16} /><span>Build your career</span></div>
              <div className="home-art-chip home-art-chip-research"><FlaskConical size={16} /><span>Explore research</span></div>
              <div className="home-art-note"><span className="home-art-note-icon"><Sparkles size={16} /></span><span><strong>One place to begin</strong><small>Discover · Understand · Apply</small></span></div>
            </div>
          </div>
          <div className="home-v2-bottomline">
            <div className="container home-v2-bottomline-inner">
              <span>Scholarships</span><i /><span>Careers</span><i /><span>Research</span><i /><span>Funding</span><i /><span>Global programmes</span>
            </div>
          </div>
        </section>

        <section className="home-v2-trust">
          <div className="container home-v2-trust-grid">
            <div><span className="trust-mini-icon"><Compass size={19} /></span><span><strong>Explore without an account</strong><small>Start searching freely.</small></span></div>
            <div><span className="trust-mini-icon"><ClipboardCheck size={19} /></span><span><strong>Understand the details</strong><small>Review eligibility and source information.</small></span></div>
            <div><span className="trust-mini-icon"><ArrowUpRight size={19} /></span><span><strong>Apply with the provider</strong><small>Continue on the official website.</small></span></div>
          </div>
        </section>

        <section className="home-v2-section home-v2-categories" id="categories">
          <div className="container">
            <div className="home-v2-section-head">
              <div>
                <span className="home-v2-kicker">START WITH A CATEGORY</span>
                <h2>What would you like to <em>explore?</em></h2>
                <p>Choose one area to see its opportunities, filters and application information.</p>
              </div>
              <Link className="home-v2-text-link" href="/explore">Explore all categories <ArrowRight size={16} /></Link>
            </div>

            <div className="home-category-tools">
              <div className="home-category-filter">
                <Search size={17} />
                <label className="visually-hidden" htmlFor="rahgo-category-filter">Find a category</label>
                <input id="rahgo-category-filter" value={categoryQuery} onChange={(event) => setCategoryQuery(event.target.value)} placeholder="Find a category..." />
                {categoryQuery && <button type="button" onClick={() => setCategoryQuery("")}>Clear</button>}
              </div>
              <span className="home-category-count">{filteredCategories.length} featured categories</span>
            </div>

            <div className="home-v2-category-grid">
              {filteredCategories.map((item) => <CategoryTile item={item} key={item.href} />)}
            </div>
            {filteredCategories.length === 0 && <p className="home-v2-empty">No matching category. Try another search.</p>}
            <div className="home-v2-all-categories"><Link href="/explore">See all opportunity types <ArrowRight size={16} /></Link></div>
          </div>
        </section>

        <section className="home-v2-section home-v2-browse" id="browse">
          <div className="container">
            <div className="home-v2-section-head">
              <div>
                <span className="home-v2-kicker">MAKE YOUR SEARCH MORE RELEVANT</span>
                <h2>Explore by place, subject <em>and timing.</em></h2>
                <p>Start broad, then narrow your search to the destinations, fields and closing periods that matter to you.</p>
              </div>
            </div>
            <div className="home-v2-browse-grid">
              <article className="home-browse-panel">
                <div className="home-panel-icon blue"><Globe2 size={21} /></div>
                <h3>Explore by country</h3>
                <p>Browse opportunities by destination and check nationality requirements on each listing.</p>
                <div className="home-chip-list">
                  {countries.map(([name, slug]) => <Link key={slug} href={"/countries/" + slug}>{name}<ArrowUpRight size={13} /></Link>)}
                </div>
              </article>

              <article className="home-browse-panel">
                <div className="home-panel-icon teal"><BookOpen size={21} /></div>
                <h3>Explore by field</h3>
                <p>Find opportunities connected to your studies, skills or professional interests.</p>
                <div className="home-chip-list">
                  {fields.map(([name, slug]) => <Link key={slug} href={"/fields/" + slug}>{name}<ArrowUpRight size={13} /></Link>)}
                </div>
              </article>

              <article className="home-browse-panel home-deadline-panel">
                <div className="home-panel-icon violet"><CalendarDays size={21} /></div>
                <h3>Explore by closing period</h3>
                <p>Dates matter. Check the exact deadline, time zone and last-checked date before applying.</p>
                <div className="home-period-list">
                  {periods.map((period) => (
                    <Link key={period.value} href={"/search?period=" + period.value}>
                      <span><strong>{period.label}</strong><small>{period.note}</small></span><ArrowUpRight size={15} />
                    </Link>
                  ))}
                </div>
                <small className="home-period-note">Period filters will return live results when the opportunity database is connected. No sample deadlines are presented as real listings.</small>
              </article>
            </div>
          </div>
        </section>

        <section className="home-v2-section home-v2-listing-info">
          <div className="container home-listing-info-grid">
            <div>
              <span className="home-v2-kicker">CLEAR INFORMATION, NOT GUESSWORK</span>
              <h2>Know what matters <em>before you apply.</em></h2>
              <p>Every published opportunity should make the important details easy to find. RAHGO is designed to show:</p>
            </div>
            <div className="home-listing-facts">
              <div><CalendarDays size={19} /><span><strong>Opening date and deadline</strong><small>With time zone and closing status.</small></span></div>
              <div><ShieldCheck size={19} /><span><strong>Original provider and source</strong><small>So you can check the announcement yourself.</small></span></div>
              <div><ClipboardCheck size={19} /><span><strong>Eligibility and benefits</strong><small>Including unknown or unconfirmed details.</small></span></div>
              <div><Clock3 size={19} /><span><strong>Last checked and update history</strong><small>To make freshness visible.</small></span></div>
            </div>
          </div>
        </section>

        <section className="home-v2-section home-v2-how" id="how-it-works">
          <div className="container">
            <div className="home-v2-section-head centered">
              <div>
                <span className="home-v2-kicker">A SIMPLE VISITOR JOURNEY</span>
                <h2>From discovery to <em>your next step.</em></h2>
                <p>You do not need an account to search. Create one when you want a personal workspace.</p>
              </div>
            </div>
            <div className="home-v2-steps">
              <article><span className="home-step-number">01</span><span className="home-step-icon"><Search size={21} /></span><h3>Search and browse</h3><p>Choose a category, destination or field. Narrow down what you are looking for.</p></article>
              <article><span className="home-step-number">02</span><span className="home-step-icon teal"><ClipboardCheck size={21} /></span><h3>Understand the opportunity</h3><p>Check requirements, funding, documents, exact dates and the original source.</p></article>
              <article><span className="home-step-number">03</span><span className="home-step-icon violet"><ArrowUpRight size={21} /></span><h3>Apply officially</h3><p>Continue to the provider's application website. RAHGO does not submit applications for you.</p></article>
            </div>
          </div>
        </section>

        <section className="home-v2-section home-v2-account">
          <div className="container home-account-panel">
            <div className="home-account-copy">
              <span className="home-v2-kicker">YOUR PERSONAL WORKSPACE</span>
              <h2>Create an account to <em>stay organised.</em></h2>
              <p>When account services are enabled, your dashboard will bring your saved opportunities and application journey together.</p>
              <div className="home-account-features">
                <span><BookmarkCheck size={17} /> Save opportunities</span>
                <span><BellRing size={17} /> Deadline alerts</span>
                <span><CalendarDays size={17} /> Track applications</span>
                <span><ShieldCheck size={17} /> Keep documents private</span>
              </div>
              <div className="home-account-actions">
                <Link className="home-primary-button" href="/register">Create your free account <ArrowRight size={17} /></Link>
                <Link className="home-secondary-link" href="/login">Already registered? Log in</Link>
              </div>
              <p className="home-account-status">Account registration and sign-in are not connected to a secure backend yet. Do not enter a real password on the current preview pages.</p>
            </div>
            <div className="home-account-visual">
              <div className="home-dashboard-window">
                <div className="home-dashboard-top"><span /><span /><span /><small>MY RAHGO WORKSPACE</small></div>
                <div className="home-dashboard-welcome"><span>YOUR NEXT STEP</span><strong>Stay on top of your plans.</strong><small>A personal space for your opportunity journey.</small></div>
                <div className="home-dashboard-row"><span className="dashboard-row-icon blue"><BookmarkCheck size={17} /></span><span><strong>Saved opportunities</strong><small>Keep interesting options together</small></span><ArrowUpRight size={15} /></div>
                <div className="home-dashboard-row"><span className="dashboard-row-icon teal"><CalendarDays size={17} /></span><span><strong>Application tracker</strong><small>Remember each step and deadline</small></span><ArrowUpRight size={15} /></div>
                <div className="home-dashboard-row"><span className="dashboard-row-icon violet"><BellRing size={17} /></span><span><strong>Personal alerts</strong><small>Stay aware of important dates</small></span><ArrowUpRight size={15} /></div>
                <div className="home-dashboard-private"><ShieldCheck size={15} /> Private workspace concept · not connected yet</div>
              </div>
            </div>
          </div>
        </section>

        <section className="home-v2-section home-v2-providers">
          <div className="container home-provider-panel">
            <div className="home-provider-icon"><Building2 size={25} /></div>
            <div>
              <span className="home-v2-kicker">FOR UNIVERSITIES, EMPLOYERS AND PROVIDERS</span>
              <h2>Share an opportunity with <em>the right people.</em></h2>
              <p>Organizations will be able to submit opportunities for review. Every submission must be checked and approved before public publication.</p>
            </div>
            <Link href="/organizations" className="home-secondary-button">For organizations <ArrowUpRight size={17} /></Link>
          </div>
        </section>
      </main>

      <SiteFooter />
    </>
  );
}

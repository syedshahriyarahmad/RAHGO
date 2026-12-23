"use client";

import Link from "next/link";
import { NewsletterSignup } from "@/components/newsletter-signup";
import { useState } from "react";
import {
  ArrowRight, ArrowUpRight, Search, GraduationCap, BriefcaseBusiness, Laptop,
  Trophy, Medal, CalendarDays, HandCoins, BookOpen, Globe2, ShieldCheck,
  Users, Zap, Bell, Microscope, CheckCircle2, UserRoundPlus
} from "lucide-react";
import { SiteFooter, SiteHeader } from "@/components/site-shell";
import { HeroArtwork } from "@/components/hero-artwork";
import { OpportunityFeed } from "@/components/opportunity-feed";

const categories = [
  { name: "Scholarships", href: "/scholarships", icon: GraduationCap, tone: "blue" },
  { name: "Jobs", href: "/jobs", icon: BriefcaseBusiness, tone: "orange" },
  { name: "Internships", href: "/internships", icon: Laptop, tone: "cyan" },
  { name: "Fellowships", href: "/fellowships", icon: Medal, tone: "pink" },
  { name: "Competitions", href: "/competitions", icon: Trophy, tone: "gold" },
  { name: "Conferences", href: "/conferences", icon: CalendarDays, tone: "blue" },
  { name: "Grants", href: "/grants", icon: HandCoins, tone: "gold" },
  { name: "Courses", href: "/courses", icon: BookOpen, tone: "cyan" }
];

const popular = [
  "Fully Funded Scholarships", "Study in Europe", "Remote Jobs",
  "Research Fellowships", "Internships", "Online Courses"
];

export default function HomePage() {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("all");

  return (
    <>
      <a className="skip-link" href="#main-content">Skip to content</a>
      <SiteHeader />
      <main id="main-content" className="rahgo-reference-home">
        <section className="rahgo-reference-hero">
          <div className="rahgo-reference-hero-glow" aria-hidden="true" />
          <div className="container rahgo-reference-hero-inner">
            <div className="rahgo-reference-copy">
              <h1>One Search.<br /><em>A World of Opportunities.</em></h1>
              <p>Discover global scholarships, jobs, internships, fellowships and more.<br className="desktop-break" /> Find opportunities that move your future forward.</p>
              <form className="rahgo-reference-search" action="/search" method="get">
                <Search size={23} aria-hidden="true" />
                <label className="visually-hidden" htmlFor="home-search">What opportunity are you looking for?</label>
                <input id="home-search" name="q" type="search" placeholder="What opportunity are you looking for?" value={query} onChange={e => setQuery(e.target.value)} />
                <label className="visually-hidden" htmlFor="home-category">All categories</label>
                <select id="home-category" name="category" value={category} onChange={e => setCategory(e.target.value)}>
                  <option value="all">All Categories</option>
                  <option value="scholarships">Scholarships</option>
                  <option value="jobs">Jobs</option>
                  <option value="internships">Internships</option>
                  <option value="fellowships">Fellowships</option>
                  <option value="grants">Grants</option>
                  <option value="courses">Courses</option>
                </select>
                <button type="submit"><Search size={16}/> Search</button>
              </form>
              <div className="rahgo-reference-quick-links">
                <Link href="/scholarships">🔥 Scholarships</Link>
                <Link href="/jobs">💼 Jobs</Link>
                <Link href="/internships">🎓 Internships</Link>
                <Link href="/remote-jobs">💻 Remote Work</Link>
                <Link href="/fellowships">🏆 Fellowships</Link>
              </div>
            </div>
            <div className="rahgo-reference-art" aria-label="Global opportunities illustration">
              <HeroArtwork />
              <span className="rahgo-reference-float float-scholar"><GraduationCap size={18}/><span>Scholarships<small>Study Abroad</small></span></span>
              <span className="rahgo-reference-float float-jobs"><BriefcaseBusiness size={18}/><span>Jobs<small>Global Career</small></span></span>
              <span className="rahgo-reference-float float-intern"><Users size={18}/><span>Internships<small>Gain Experience</small></span></span>
              <span className="rahgo-reference-float float-fellow"><Microscope size={18}/><span>Fellowships<small>Research &amp; Innovate</small></span></span>
            </div>
          </div>
        </section>

        <section className="container rahgo-reference-discovery">
          <div className="rahgo-reference-popular">
            <h2><span>🔥</span> Popular Searches <Link href="/explore">View All <ArrowRight size={14}/></Link></h2>
            <div>{popular.map(term => <Link key={term} href={"/search?q=" + encodeURIComponent(term)}><Search size={14}/>{term}</Link>)}</div>
          </div>
          <div className="rahgo-reference-categories" id="categories">
            <h2><span className="rahgo-reference-grid-icon">▦</span> Explore by Category</h2>
            <div className="rahgo-reference-category-grid">
              {categories.map(({name,href,icon:Icon,tone}) => <Link href={href} key={name} className="rahgo-reference-category">
                <span className={"rahgo-reference-category-icon " + tone}><Icon size={33} strokeWidth={1.8}/></span>
                <strong>{name}</strong><span className="rahgo-reference-category-arrow"><ArrowRight size={13}/></span>
              </Link>)}
            </div>
          </div>
        </section>

        <section className="container rahgo-reference-discovery rahgo-home-live-section" aria-labelledby="rahgo-live-scholarships">
          <div className="rahgo-reference-popular">
            <h2 id="rahgo-live-scholarships">Latest verified scholarships</h2>
            <p>Only records approved by RAHGO and checked against their original provider sources appear here.</p>
          </div>
          <OpportunityFeed endpoint="/api/v1/opportunities?kind=scholarship" label="scholarships" />
        </section>

        <section className="container rahgo-reference-discovery rahgo-home-live-section" aria-labelledby="rahgo-live-internships">
          <div className="rahgo-reference-popular">
            <h2 id="rahgo-live-internships">Latest verified internships</h2>
            <p>Review the provider, eligibility and deadline, then continue through the official application link.</p>
          </div>
          <OpportunityFeed endpoint="/api/v1/opportunities?kind=internship" label="internships" />
        </section>

        <section className="container rahgo-reference-trust" aria-label="RAHGO platform features">
          <div><ShieldCheck/><span><strong>Trusted Sources</strong><small>Verified &amp; Reliable</small></span></div>
          <div><Users/><span><strong>Global Opportunities</strong><small>Explore across countries</small></span></div>
          <div><Zap/><span><strong>Smart Discovery</strong><small>Find relevant options</small></span></div>
          <div><Bell/><span><strong>Deadline Alerts</strong><small>Keep track of key dates</small></span></div>
          <div><Globe2/><span><strong>Multilingual Support</strong><small>More languages planned</small></span></div>
        </section>

        <section className="container rahgo-reference-how" id="how-it-works">
          <div className="rahgo-reference-how-title"><h2>How RAHGO <em>Works?</em></h2><p>Get started in just a few simple steps</p></div>
          <div className="rahgo-reference-steps">
            <article><span className="step-bubble">1 <Search size={18}/></span><strong>Search</strong><small>Find the best opportunities</small></article>
            <ArrowRight className="step-arrow"/>
            <article><span className="step-bubble">2 <UserRoundPlus size={18}/></span><strong>Create Account</strong><small>Save and track your progress</small></article>
            <ArrowRight className="step-arrow"/>
            <article><span className="step-bubble">3 <BookOpen size={18}/></span><strong>Apply</strong><small>Submit your application</small></article>
            <ArrowRight className="step-arrow"/>
            <article><span className="step-bubble">4 <CheckCircle2 size={18}/></span><strong>Achieve More</strong><small>Build a brighter future</small></article>
          </div>
          <aside className="rahgo-reference-cta">
            <div><h2>Start your journey today!</h2><p>Join RAHGO and unlock a world<br/> of opportunities.</p><Link href="/register">Create Free Account <ArrowRight size={15}/></Link></div>
            <span aria-hidden="true">✈</span>
          </aside>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}

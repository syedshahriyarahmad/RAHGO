"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { ElementType, ReactNode } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  Search,
  GraduationCap,
  BriefcaseBusiness,
  Laptop,
  Users,
  HandCoins,
  Globe2,
  ShieldCheck,
  Target,
  ClipboardCheck,
  Compass,
  Sparkles,
  FileSearch
} from "lucide-react";
import { SiteFooter, SiteHeader } from "@/components/site-shell";
import { HeroArtwork } from "@/components/hero-artwork";

type Category = {
  name: string;
  href: string;
  icon: ElementType;
  tone: "blue" | "teal" | "violet" | "gold";
};

const categories: Category[] = [
  { name: "Scholarships", href: "/scholarships", icon: GraduationCap, tone: "blue" },
  { name: "Jobs", href: "/jobs", icon: BriefcaseBusiness, tone: "teal" },
  { name: "Internships", href: "/internships", icon: Laptop, tone: "violet" },
  { name: "Fellowships", href: "/fellowships", icon: Users, tone: "gold" },
  { name: "Grants", href: "/grants", icon: HandCoins, tone: "teal" },
  { name: "Remote Opportunities", href: "/remote-jobs", icon: Globe2, tone: "blue" }
];

const popularSearches = [
  "Fully Funded Scholarships",
  "Remote Jobs",
  "International Internships",
  "Research Grants",
  "No IELTS Scholarships"
];

function Reveal({ children, className = "" }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;

    element.classList.add("rahgo-reveal-ready");
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          element.classList.add("rahgo-reveal-visible");
          observer.unobserve(element);
        }
      },
      { threshold: 0.12, rootMargin: "0px 0px -35px 0px" }
    );

    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return <div ref={ref} className={className}>{children}</div>;
}

function CategoryCard({ item, index }: { item: Category; index: number }) {
  const Icon = item.icon;
  return (
    <Reveal className="rahgo-category-reveal" >
      <Link href={item.href} className="rahgo-category-card" style={{ animationDelay: (index * 45) + "ms" }}>
        <span className={"rahgo-category-icon " + item.tone}>
          <Icon size={23} strokeWidth={1.75} />
        </span>
        <span className="rahgo-category-name">{item.name}</span>
        <ArrowUpRight size={16} className="rahgo-category-arrow" aria-hidden="true" />
      </Link>
    </Reveal>
  );
}

function NetworkArtwork() {
  return (
    <div className="rahgo-network-art" aria-hidden="true">
      <svg viewBox="0 0 620 360" role="presentation">
        <defs>
          <radialGradient id="rahgoNetworkGlow">
            <stop offset="0%" stopColor="#38bdf8" stopOpacity=".45" />
            <stop offset="100%" stopColor="#38bdf8" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="rahgoNetworkLine" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#60a5fa" stopOpacity=".12" />
            <stop offset="50%" stopColor="#67e8f9" stopOpacity=".9" />
            <stop offset="100%" stopColor="#14b8a6" stopOpacity=".2" />
          </linearGradient>
        </defs>
        <circle cx="310" cy="174" r="152" fill="url(#rahgoNetworkGlow)" />
        <ellipse cx="310" cy="174" rx="247" ry="92" fill="none" stroke="#60a5fa" strokeOpacity=".35" strokeWidth="1.2" transform="rotate(-17 310 174)" />
        <ellipse cx="310" cy="174" rx="188" ry="128" fill="none" stroke="#2dd4bf" strokeOpacity=".22" strokeWidth="1" transform="rotate(38 310 174)" />
        <g fill="none" stroke="url(#rahgoNetworkLine)" strokeWidth="1.2">
          <path d="M82 154 158 111 239 139 310 66 394 111 480 74 548 145" />
          <path d="M82 154 141 236 228 211 310 286 401 226 484 251 548 145" />
          <path d="M158 111 141 236M239 139 228 211M310 66 310 286M394 111 401 226M480 74 484 251" />
          <path d="M82 154 228 211 394 111 548 145M158 111 310 286 480 74" />
          <path d="M141 236 239 139 401 226 480 74" />
        </g>
        <g fill="#9be7ff">
          <circle cx="82" cy="154" r="4"/><circle cx="158" cy="111" r="4"/><circle cx="239" cy="139" r="5"/>
          <circle cx="310" cy="66" r="5"/><circle cx="394" cy="111" r="4"/><circle cx="480" cy="74" r="5"/>
          <circle cx="548" cy="145" r="4"/><circle cx="141" cy="236" r="4"/><circle cx="228" cy="211" r="4"/>
          <circle cx="310" cy="286" r="5"/><circle cx="401" cy="226" r="5"/><circle cx="484" cy="251" r="4"/>
        </g>
        <g fill="#fff">
          <circle cx="82" cy="154" r="1.5"/><circle cx="239" cy="139" r="1.5"/><circle cx="310" cy="66" r="1.5"/>
          <circle cx="480" cy="74" r="1.5"/><circle cx="310" cy="286" r="1.5"/><circle cx="401" cy="226" r="1.5"/>
        </g>
      </svg>
      <span className="rahgo-network-label network-label-one"><Globe2 size={15}/> Global discovery</span>
      <span className="rahgo-network-label network-label-two"><Target size={15}/> Relevant results</span>
      <span className="rahgo-network-label network-label-three"><ShieldCheck size={15}/> Source awareness</span>
    </div>
  );
}

export default function HomePage() {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("all");

  return (
    <>
      <a className="skip-link" href="#main-content">Skip to content</a>
      <SiteHeader />

      <main id="main-content" className="rahgo-home">
        {/* 2. Hero */}
        <section className="rahgo-hero">
          <div className="rahgo-hero-backdrop" aria-hidden="true">
            <span className="rahgo-hero-grid" />
            <span className="rahgo-hero-glow hero-glow-one" />
            <span className="rahgo-hero-glow hero-glow-two" />
          </div>
          <div className="container rahgo-hero-layout">
            <div className="rahgo-hero-copy">
              <span className="rahgo-eyebrow"><span /> GLOBAL OPPORTUNITY DISCOVERY</span>
              <h1>One Search.<br /><em>A World of Opportunities.</em></h1>
              <p>Discover global scholarships, jobs, internships, fellowships and more. Find opportunities that move your future forward.</p>

              <form className="rahgo-searchbar" action="/search" method="get">
                <Search size={21} aria-hidden="true" />
                <label className="visually-hidden" htmlFor="rahgo-search-query">What opportunity are you looking for?</label>
                <input
                  id="rahgo-search-query"
                  name="q"
                  type="search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="What opportunity are you looking for?"
                  autoComplete="off"
                />
                <label className="visually-hidden" htmlFor="rahgo-search-category">Choose opportunity category</label>
                <select id="rahgo-search-category" name="category" value={category} onChange={(event) => setCategory(event.target.value)}>
                  <option value="all">All categories</option>
                  <option value="scholarships">Scholarships</option>
                  <option value="jobs">Jobs</option>
                  <option value="internships">Internships</option>
                  <option value="fellowships">Fellowships</option>
                  <option value="grants">Grants</option>
                  <option value="remote-jobs">Remote opportunities</option>
                </select>
                <button type="submit">Search <ArrowRight size={17} /></button>
              </form>

              <div className="rahgo-hero-categories" aria-label="Popular opportunity types">
                <Link href="/scholarships">Scholarships</Link><span>·</span>
                <Link href="/jobs">Jobs</Link><span>·</span>
                <Link href="/internships">Internships</Link><span>·</span>
                <Link href="/remote-jobs">Remote Work</Link><span>·</span>
                <Link href="/fellowships">Fellowships</Link>
              </div>
              <div className="rahgo-hero-note"><ShieldCheck size={15} /> Free public discovery · Apply through official providers</div>
            </div>

            <div className="rahgo-hero-visual" aria-label="Three-dimensional global opportunities illustration">
              <span className="rahgo-hero-orbit orbit-one" />
              <span className="rahgo-hero-orbit orbit-two" />
              <span className="rahgo-hero-orbit orbit-three" />
              <span className="rahgo-hero-particle particle-one" />
              <span className="rahgo-hero-particle particle-two" />
              <span className="rahgo-hero-particle particle-three" />
              <HeroArtwork />
              <div className="rahgo-floating-card floating-study"><GraduationCap size={17}/><span>Scholarships<small>Study worldwide</small></span></div>
              <div className="rahgo-floating-card floating-career"><BriefcaseBusiness size={17}/><span>Global careers<small>Find your next role</small></span></div>
              <div className="rahgo-floating-card floating-research"><Globe2 size={17}/><span>Fellowships & grants<small>Explore more paths</small></span></div>
            </div>
          </div>
        </section>

        {/* 3. Popular searches */}
        <section className="rahgo-popular-section">
          <div className="container rahgo-popular-inner">
            <div className="rahgo-popular-title">
              <span className="rahgo-popular-symbol"><Search size={17}/></span>
              <span><strong>Popular searches</strong><small>Start with what you have in mind</small></span>
            </div>
            <div className="rahgo-popular-pills">
              {popularSearches.map((term) => (
                <Link key={term} href={"/search?q=" + encodeURIComponent(term)}>{term}<ArrowUpRight size={13}/></Link>
              ))}
            </div>
          </div>
        </section>

        {/* 4. Six homepage categories */}
        <section className="rahgo-section rahgo-categories-section" id="categories">
          <div className="container">
            <div className="rahgo-section-heading">
              <div>
                <span className="rahgo-kicker">EXPLORE OPPORTUNITIES</span>
                <h2>Choose your next <em>direction.</em></h2>
              </div>
              <Link className="rahgo-section-link" href="/explore">Explore all categories <ArrowRight size={16}/></Link>
            </div>
            <div className="rahgo-category-grid">
              {categories.map((item, index) => <CategoryCard key={item.href} item={item} index={index} />)}
            </div>
          </div>
        </section>

        {/* 5. Latest opportunities — real records only */}
        <section className="rahgo-section rahgo-latest-section">
          <div className="container">
            <div className="rahgo-section-heading">
              <div>
                <span className="rahgo-kicker">LATEST OPPORTUNITIES</span>
                <h2>New paths start with <em>discovery.</em></h2>
                <p>Browse published opportunities and check their original provider information.</p>
              </div>
              <Link className="rahgo-section-link" href="/explore">Explore all opportunities <ArrowRight size={16}/></Link>
            </div>
            <div className="rahgo-opportunities-empty">
              <span className="rahgo-empty-icon"><FileSearch size={24}/></span>
              <div>
                <strong>Opportunity listings are being connected.</strong>
                <p>New listings will appear here after their source, details and deadline have been reviewed. We do not publish sample or invented opportunities.</p>
              </div>
              <Link href="/explore" className="rahgo-outline-button">Browse categories <ArrowRight size={15}/></Link>
            </div>
          </div>
        </section>

        {/* 6. Why RAHGO */}
        <section className="rahgo-why-section">
          <div className="container rahgo-why-layout">
            <div className="rahgo-why-copy">
              <span className="rahgo-eyebrow"><span /> WHY RAHGO</span>
              <h2>Your World.<br/><em>Your Opportunities.<br/>One Platform.</em></h2>
              <p>One clear place to discover opportunities, understand what they require and decide on your next step.</p>
              <Link href="/about" className="rahgo-light-link">Discover RAHGO <ArrowRight size={16}/></Link>
            </div>
            <div className="rahgo-why-content">
              <NetworkArtwork />
              <div className="rahgo-benefit-grid">
                <article><span><Globe2 size={19}/></span><strong>Discover globally</strong><small>Explore opportunities from different countries and providers.</small></article>
                <article><span><Target size={19}/></span><strong>Find relevant options</strong><small>Use categories and search terms to narrow your choices.</small></article>
                <article><span><ClipboardCheck size={19}/></span><strong>Understand eligibility</strong><small>Review requirements and source information before applying.</small></article>
                <article><span><Compass size={19}/></span><strong>Keep your journey organised</strong><small>Personal tools are planned for saving and tracking opportunities.</small></article>
              </div>
            </div>
          </div>
        </section>

        {/* 7. How it works */}
        <section className="rahgo-section rahgo-how-section" id="how-it-works">
          <div className="container">
            <div className="rahgo-section-heading rahgo-centered-heading">
              <div>
                <span className="rahgo-kicker">HOW IT WORKS</span>
                <h2>Three steps to <em>move forward.</em></h2>
                <p>Start exploring without creating an account.</p>
              </div>
            </div>
            <div className="rahgo-how-grid">
              <Reveal className="rahgo-how-reveal"><article className="rahgo-how-card"><span className="rahgo-how-number">01</span><span className="rahgo-how-icon blue"><Search size={23}/></span><h3>Discover</h3><p>Find global opportunities through search and categories.</p></article></Reveal>
              <Reveal className="rahgo-how-reveal"><article className="rahgo-how-card"><span className="rahgo-how-number">02</span><span className="rahgo-how-icon teal"><ClipboardCheck size={23}/></span><h3>Explore</h3><p>Check eligibility, requirements, deadlines and original sources.</p></article></Reveal>
              <Reveal className="rahgo-how-reveal"><article className="rahgo-how-card"><span className="rahgo-how-number">03</span><span className="rahgo-how-icon violet"><ArrowUpRight size={23}/></span><h3>Apply</h3><p>Move forward with your goals through the official provider.</p></article></Reveal>
            </div>
          </div>
        </section>

        {/* 8. AI discovery — roadmap feature, not claimed as live */}
        <section className="rahgo-ai-section">
          <div className="container rahgo-ai-layout">
            <div className="rahgo-ai-visual" aria-hidden="true">
              <div className="rahgo-ai-ring ai-ring-one" />
              <div className="rahgo-ai-ring ai-ring-two" />
              <div className="rahgo-ai-orb"><span/><i/><b/></div>
              <span className="rahgo-ai-particle ai-particle-one" />
              <span className="rahgo-ai-particle ai-particle-two" />
              <span className="rahgo-ai-particle ai-particle-three" />
              <div className="rahgo-ai-float ai-float-left"><Sparkles size={15}/> Discover</div>
              <div className="rahgo-ai-float ai-float-right"><ClipboardCheck size={15}/> Review</div>
            </div>
            <div className="rahgo-ai-copy">
              <span className="rahgo-kicker">INTELLIGENT DISCOVERY</span>
              <h2>Discover More with <em>Intelligent AI.</em></h2>
              <p>RAHGO is being built with AI-assisted discovery to help find, organize and monitor opportunities from different sources. New listings will still require human review before publication.</p>
              <Link href="/explore" className="rahgo-primary-button">Explore RAHGO <ArrowRight size={16}/></Link>
            </div>
          </div>
        </section>

        {/* 9. Final call to action */}
        <section className="rahgo-final-section">
          <div className="container rahgo-final-panel">
            <div className="rahgo-final-copy">
              <span className="rahgo-kicker">YOUR NEXT STEP STARTS HERE</span>
              <h2>Your Next Opportunity <em>Starts Here.</em></h2>
              <p>Explore opportunities around the world with RAHGO.</p>
              <Link href="/explore" className="rahgo-final-button">Start Exploring — It's Free <ArrowRight size={17}/></Link>
            </div>
            <div className="rahgo-final-art" aria-hidden="true">
              <span className="rahgo-final-glass" />
              <span className="rahgo-final-ring final-ring-one" />
              <span className="rahgo-final-ring final-ring-two" />
              <span className="rahgo-final-spark spark-a" />
              <span className="rahgo-final-spark spark-b" />
            </div>
          </div>
        </section>
      </main>

      {/* 10. Footer */}
      <SiteFooter />
    </>
  );
}

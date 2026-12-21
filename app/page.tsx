"use client";

import React, { useMemo, useState } from "react";
import {
  ArrowRight, ArrowUpRight, Search, GraduationCap, BriefcaseBusiness,
  Lightbulb, HandCoins, FlaskConical, Trophy, HeartHandshake, Globe2,
  CalendarDays, BookOpen, Users, ShieldCheck, Sparkles, MapPin, Compass,
  Clock3, ExternalLink, Rocket
} from "lucide-react";

type Category = {
  name: string;
  description: string;
  icon: React.ElementType;
  color: string;
  slug: string;
};

const categories: Category[] = [
  { name: "Scholarships", description: "Study funding, tuition support and academic awards.", icon: GraduationCap, color: "violet", slug: "scholarships" },
  { name: "Jobs", description: "Local, international, remote and freelance careers.", icon: BriefcaseBusiness, color: "blue", slug: "jobs" },
  { name: "Internships", description: "Practical experience and early-career pathways.", icon: Lightbulb, color: "amber", slug: "internships" },
  { name: "Fellowships", description: "Leadership, academic and professional programmes.", icon: Globe2, color: "teal", slug: "fellowships" },
  { name: "Research", description: "Research positions, calls and academic projects.", icon: FlaskConical, color: "cyan", slug: "research" },
  { name: "Grants", description: "Funding for ideas, projects and organizations.", icon: HandCoins, color: "rose", slug: "grants" },
  { name: "Competitions", description: "Challenges, awards, prizes and startup contests.", icon: Trophy, color: "orange", slug: "competitions" },
  { name: "Events", description: "Conferences, workshops and exchange programmes.", icon: CalendarDays, color: "indigo", slug: "events" },
  { name: "Volunteering", description: "Community projects and ways to contribute.", icon: HeartHandshake, color: "green", slug: "volunteering" },
  { name: "Courses", description: "Online learning and professional certifications.", icon: BookOpen, color: "purple", slug: "courses" },
  { name: "Apprenticeships", description: "Learn while gaining hands-on work experience.", icon: Users, color: "pink", slug: "apprenticeships" },
  { name: "Startup & Innovation", description: "Incubators, accelerators and innovation programmes.", icon: Rocket, color: "gold", slug: "startup-innovation" }
];

const h = React.createElement;

function Brand() {
  return h("a", { className: "brand", href: "#top", "aria-label": "RAHGO home" },
    h("span", { className: "brand-symbol" }, "R"),
    h("span", { className: "brand-word" }, "RAHGO", h("small", null, "OPPORTUNITY DISCOVERY"))
  );
}

function Header() {
  return h("header", { className: "site-header" },
    h("div", { className: "container nav-inner" },
      h(Brand),
      h("nav", { className: "nav-links", "aria-label": "Main navigation" },
        h("a", { href: "#categories" }, "Explore"),
        h("a", { href: "#opportunities" }, "Opportunities"),
        h("a", { href: "#how" }, "How it works"),
        h("a", { href: "#guides" }, "Guides"),
        h("a", { href: "/platform-architecture" }, "Platform")
      ),
      h("a", { className: "nav-button", href: "#categories" }, "Start exploring", h(ArrowUpRight, { size: 16 }))
    )
  );
}

function CategoryCard({ item, index }: { item: Category; index: number }) {
  return h("a", { className: "category-card card-" + item.color, href: "#opportunities", style: { animationDelay: (index * 45) + "ms" } },
    h("div", { className: "category-card-top" },
      h("span", { className: "category-icon" }, h(item.icon, { size: 24, strokeWidth: 1.8 })),
      h("span", { className: "card-arrow" }, h(ArrowUpRight, { size: 17 }))
    ),
    h("h3", null, item.name),
    h("p", null, item.description),
    h("span", { className: "category-link" }, "Explore category", h(ArrowRight, { size: 14 }))
  );
}

function Footer() {
  return h("footer", { className: "site-footer" },
    h("div", { className: "container footer-main" },
      h("div", { className: "footer-brand" },
        h(Brand),
        h("p", null, "One Search. A World of Opportunities."),
        h("p", { className: "footer-disclaimer" }, "An independent discovery platform. Always review the original provider's information.")
      ),
      h("div", { className: "footer-column" }, h("h4", null, "Discover"), h("a", { href: "#categories" }, "Opportunity categories"), h("a", { href: "#opportunities" }, "Latest opportunities"), h("a", { href: "#regions" }, "Explore by region")),
      h("div", { className: "footer-column" }, h("h4", null, "Learn"), h("a", { href: "#how" }, "How RAHGO works"), h("a", { href: "#guides" }, "Career guides"), h("a", { href: "#trust" }, "Trust principles")),
      h("div", { className: "footer-column" }, h("h4", null, "Platform"), h("a", { href: "/about" }, "About RAHGO"), h("a", { href: "/contact" }, "Contact"), h("a", { href: "/privacy" }, "Privacy"), h("a", { href: "/platform-architecture" }, "Platform architecture"), h("a", { href: "/mobile-app" }, "Mobile application"), h("a", { href: "/api-reference" }, "API reference"))
    ),
    h("div", { className: "container footer-bottom" }, h("span", null, "© 2026 RAHGO. Built for opportunity seekers everywhere."), h("span", null, "Early development preview · Live listings are not connected."))
  );
}

export default function HomePage() {
  const [query, setQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState("All");
  const filteredCategories = useMemo(() => categories.filter((item) => {
    const matchesQuery = (item.name + " " + item.description).toLowerCase().includes(query.toLowerCase());
    return matchesQuery && (activeCategory === "All" || item.name === activeCategory);
  }), [query, activeCategory]);

  return h(React.Fragment, null,
    h("a", { className: "skip-link", href: "#main-content" }, "Skip to content"),
    h("div", { id: "top" }),
    h(Header),
    h("main", { id: "main-content" },
      h("section", { className: "hero-section" },
        h("div", { className: "hero-mesh" }),
        h("div", { className: "hero-grid-lines" }),
        h("div", { className: "container hero-layout" },
          h("div", { className: "hero-copy reveal" },
            h("div", { className: "hero-pill" }, h("span", { className: "pulse-dot" }), "THE WORLD IS FULL OF POSSIBILITIES"),
            h("h1", null, "One Search.", h("br"), h("span", null, "A World of"), h("br"), h("em", null, "Opportunities.")),
            h("p", { className: "hero-description" }, "Scholarships, careers, research, funding and more. Find your next move with a clearer path from discovery to the original source."),
            h("div", { className: "hero-search" },
              h("div", { className: "hero-search-input" },
                h(Search, { size: 19 }),
                h("input", { type: "search", value: query, placeholder: "Search opportunity categories...", "aria-label": "Search opportunity categories", onChange: (event: any) => { setQuery(event.target.value); setActiveCategory("All"); } })
              ),
              h("a", { className: "hero-search-button", href: "#categories" }, "Explore", h(ArrowRight, { size: 17 }))
            ),
            h("div", { className: "quick-searches" },
              h("span", null, "QUICK EXPLORE"),
              ...["Scholarships", "Jobs", "Internships", "Grants"].map((name) => h("button", { key: name, type: "button", onClick: () => { setActiveCategory(name); setQuery(""); } }, name))
            ),
            h("div", { className: "hero-trust-note" }, h(ShieldCheck, { size: 15 }), "Built around original sources and transparent checks.")
          ),
          h("div", { className: "hero-art", "aria-hidden": "true" },
            h("div", { className: "art-orbit orbit-one" }),
            h("div", { className: "art-orbit orbit-two" }),
            h("div", { className: "art-orbit orbit-three" }),
            h("div", { className: "art-orb orb-purple" }),
            h("div", { className: "art-orb orb-cyan" }),
            h("div", { className: "art-orb orb-gold" }),
            h("div", { className: "art-glass-card glass-main" },
              h("div", { className: "glass-topline" }, h("span", null, "YOUR NEXT CHAPTER"), h(Sparkles, { size: 16 })),
              h("div", { className: "glass-heading" }, "Discover", h("br"), h("span", null, "what's possible.")),
              h("div", { className: "glass-pills" }, h("span", null, "LEARN"), h("span", null, "GROW"), h("span", null, "BUILD")),
              h("div", { className: "glass-footer" }, h("span", null, "RAHGO DISCOVERY"), h(ArrowUpRight, { size: 15 }))
            ),
            h("div", { className: "art-float-card float-top" }, h("span", { className: "float-icon float-violet" }, h(GraduationCap, { size: 19 })), h("span", null, h("b", null, "Scholarships"), h("small", null, "A path to learn"))),
            h("div", { className: "art-float-card float-bottom" }, h("span", { className: "float-icon float-teal" }, h(BriefcaseBusiness, { size: 19 })), h("span", null, h("b", null, "Career paths"), h("small", null, "A space to grow"))),
            h("div", { className: "art-spark spark-one" }, "✦"),
            h("div", { className: "art-spark spark-two" }, "✧")
          )
        ),
        h("div", { className: "hero-bottom-line" },
          h("div", { className: "container hero-bottom-inner" },
            h("span", null, "LEARNING"), h("i"), h("span", null, "CAREER"), h("i"), h("span", null, "FUNDING"), h("i"), h("span", null, "RESEARCH"), h("i"), h("span", null, "GLOBAL GROWTH")
          )
        )
      ),

      h("section", { className: "section categories-section", id: "categories" },
        h("div", { className: "container" },
          h("div", { className: "section-heading reveal" },
            h("div", null, h("div", { className: "section-kicker" }, "EXPLORE YOUR POSSIBILITIES"), h("h2", null, "One platform.", h("br"), h("span", null, "Many directions.")), h("p", null, "Choose a path that matches where you want to go next.")),
            h("div", { className: "heading-side-note" }, h(Compass, { size: 20 }), h("span", null, "12 opportunity types", h("small", null, "A shared discovery experience")))
          ),
          h("div", { className: "category-filter reveal" },
            h("div", { className: "filter-label" }, "BROWSE CATEGORIES"),
            h("div", { className: "filter-pills" },
              ...["All", "Scholarships", "Jobs", "Internships", "Fellowships"].map((name) => h("button", { key: name, className: activeCategory === name ? "filter-pill active" : "filter-pill", type: "button", onClick: () => setActiveCategory(name) }, name))
            )
          ),
          h("div", { className: "category-grid" }, ...filteredCategories.map((item, index) => h(CategoryCard, { key: item.slug, item, index }))),
          filteredCategories.length === 0 ? h("p", { className: "filter-empty" }, "No category matched. Try a different search.") : null,
          h("div", { className: "categories-footnote" }, "Search currently filters these category guides only. Live opportunity records will be connected in a later development phase.")
        )
      ),

      h("section", { className: "opportunity-section", id: "opportunities" },
        h("div", { className: "container opportunity-layout" },
          h("div", { className: "opportunity-copy reveal" },
            h("div", { className: "section-kicker light-kicker" }, "DISCOVERY WITH CLARITY"),
            h("h2", null, "Find the right door.", h("br"), h("span", null, "Know where it leads.")),
            h("p", null, "RAHGO is being built to bring opportunity information together while keeping the original provider at the centre."),
            h("div", { className: "opportunity-points" }, h("div", null, h(Globe2, { size: 18 }), "Original provider links"), h("div", null, h(ShieldCheck, { size: 18 }), "Visible verification history"), h("div", null, h(Clock3, { size: 18 }), "Deadline and update checks"))
          ),
          h("div", { className: "opportunity-preview reveal" },
            h("div", { className: "preview-top" }, h("span", { className: "preview-spark" }, h(Sparkles, { size: 17 })), h("span", null, "OPPORTUNITY FEED"), h("b", null, "IN DEVELOPMENT")),
            h("div", { className: "preview-empty-orb" }, h(Search, { size: 28 })),
            h("h3", null, "Your next opportunity will appear here."),
            h("p", null, "Live listings are not connected yet. We will add real opportunities only after their source information is collected and reviewed."),
            h("div", { className: "preview-status-row" }, h("span", null, "Source ingestion"), h("b", null, "Planned")),
            h("div", { className: "preview-status-row" }, h("span", null, "Editorial verification"), h("b", null, "Planned")),
            h("div", { className: "preview-status-row" }, h("span", null, "Personal recommendations"), h("b", null, "Planned"))
          )
        )
      ),

      h("section", { className: "section region-section", id: "regions" },
        h("div", { className: "container region-layout" },
          h("div", { className: "region-copy reveal" },
            h("div", { className: "section-kicker" }, "OPPORTUNITIES HAVE NO BORDERS"),
            h("h2", null, "Think global.", h("br"), h("span", null, "Explore anywhere.")),
            h("p", null, "The platform is designed for country-based discovery, eligibility by nationality and time-zone-aware deadlines.")
          ),
          h("div", { className: "region-globe reveal" },
            h("div", { className: "globe-ring ring-a" }),
            h("div", { className: "globe-ring ring-b" }),
            h("div", { className: "globe-sphere" }, h(Globe2, { size: 88, strokeWidth: 1 })),
            h("span", { className: "region-tag region-europe" }, "EUROPE"),
            h("span", { className: "region-tag region-asia" }, "ASIA PACIFIC"),
            h("span", { className: "region-tag region-americas" }, "AMERICAS"),
            h("span", { className: "region-tag region-africa" }, "AFRICA"),
            h("span", { className: "region-tag region-mena" }, "MIDDLE EAST")
          )
        ),
        h("div", { className: "container region-note" }, h(MapPin, { size: 15 }), "Regional search filters are part of the roadmap; no regional listings are currently connected.")
      ),

      h("section", { className: "section how-section", id: "how" },
        h("div", { className: "container" },
          h("div", { className: "section-heading centered reveal" },
            h("div", null, h("div", { className: "section-kicker" }, "A CLEARER JOURNEY"), h("h2", null, "From searching to ", h("span", null, "moving forward.")), h("p", null, "A simple process that puts useful information and original sources first."))
          ),
          h("div", { className: "steps-grid" },
            h("article", { className: "step-card step-one" }, h("span", { className: "step-number" }, "01"), h("div", { className: "step-icon" }, h(Search, { size: 22 })), h("h3", null, "Discover"), h("p", null, "Explore opportunities by type, country, education, field and career interests.")),
            h("article", { className: "step-card step-two" }, h("span", { className: "step-number" }, "02"), h("div", { className: "step-icon" }, h(ShieldCheck, { size: 22 })), h("h3", null, "Check the source"), h("p", null, "Review eligibility, deadlines and exactly which details have been checked.")),
            h("article", { className: "step-card step-three" }, h("span", { className: "step-number" }, "03"), h("div", { className: "step-icon" }, h(ExternalLink, { size: 22 })), h("h3", null, "Apply with the provider"), h("p", null, "Continue to the original organization or application portal. You stay in control."))
          )
        )
      ),

      h("section", { className: "trust-section", id: "trust" },
        h("div", { className: "trust-decoration" }),
        h("div", { className: "container trust-layout" },
          h("div", { className: "trust-copy reveal" },
            h("div", { className: "section-kicker light-kicker" }, "TRANSPARENCY BY DESIGN"),
            h("h2", null, "Trust is not a badge.", h("br"), h("span", null, "It is what you can verify.")),
            h("p", null, "A single green tick cannot guarantee everything. RAHGO is designed to explain the source and evidence behind each individual check.")
          ),
          h("div", { className: "trust-list reveal" },
            h("div", { className: "trust-item" }, h("span", null, h(Globe2, { size: 19 })), h("div", null, h("b", null, "Official source identified"), h("small", null, "Know which provider page the information came from."))),
            h("div", { className: "trust-item" }, h("span", null, h(Search, { size: 19 })), h("div", null, h("b", null, "Details reviewed"), h("small", null, "See which eligibility and application details were checked."))),
            h("div", { className: "trust-item" }, h("span", null, h(CalendarDays, { size: 19 })), h("div", null, h("b", null, "Deadline checked"), h("small", null, "See when an important date was last checked."))),
            h("div", { className: "trust-item" }, h("span", null, h(ExternalLink, { size: 19 })), h("div", null, h("b", null, "Application link checked"), h("small", null, "Continue to the provider's actual application page.")))
          )
        )
      ),

      h("section", { className: "section guides-section", id: "guides" },
        h("div", { className: "container" },
          h("div", { className: "section-heading reveal" },
            h("div", null, h("div", { className: "section-kicker" }, "TOOLS FOR YOUR NEXT STEP"), h("h2", null, "More than a search.", h("br"), h("span", null, "A little direction, too.")), h("p", null, "Career and application guidance is planned alongside opportunity discovery."))
          ),
          h("div", { className: "guide-grid" },
            h("article", { className: "guide-card guide-lilac" }, h("span", null, h(BookOpen, { size: 23 })), h("small", null, "APPLICATION GUIDE"), h("h3", null, "Make your application clearer."), h("p", null, "Practical guidance for CVs, personal statements and application preparation."), h("b", null, "Planned content")),
            h("article", { className: "guide-card guide-peach" }, h("span", null, h(ShieldCheck, { size: 23 })), h("small", null, "SAFETY GUIDE"), h("h3", null, "Spot misleading opportunities."), h("p", null, "Learn how to check provider websites, suspicious fees and application links."), h("b", null, "Planned content")),
            h("article", { className: "guide-card guide-mint" }, h("span", null, h(Rocket, { size: 23 })), h("small", null, "CAREER GUIDE"), h("h3", null, "Plan your next move."), h("p", null, "Explore skills, early-career pathways and professional development."), h("b", null, "Planned content"))
          )
        )
      ),

      h("section", { className: "closing-section" },
        h("div", { className: "container closing-panel" },
          h("div", { className: "closing-glow" }),
          h("div", { className: "closing-content" },
            h("div", { className: "closing-kicker" }, h(Sparkles, { size: 16 }), "YOUR NEXT CHAPTER STARTS HERE"),
            h("h2", null, "Big possibilities.", h("br"), h("span", null, "One place to begin.")),
            h("p", null, "RAHGO — One Search. A World of Opportunities."),
            h("a", { href: "#categories", className: "closing-button" }, "Explore the categories", h(ArrowRight, { size: 17 }))
          ),
          h("div", { className: "closing-art", "aria-hidden": "true" }, h("div", { className: "closing-cube cube-one" }), h("div", { className: "closing-cube cube-two" }), h("div", { className: "closing-cube cube-three" }))
        )
      )
    ),
    h(Footer)
  );
}

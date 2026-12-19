"use client";

import React, { useState } from "react";

type Category = {
  title: string;
  detail: string;
  icon: string;
  slug: string;
};

const categories: Category[] = [
  { title: "Scholarships", detail: "Funding for study, tuition and academic growth.", icon: "✦", slug: "scholarships" },
  { title: "Jobs", detail: "Career opportunities across industries and countries.", icon: "↗", slug: "jobs" },
  { title: "Internships", detail: "Practical experience and early-career pathways.", icon: "⌁", slug: "internships" },
  { title: "Fellowships", detail: "Professional, academic and leadership programmes.", icon: "◇", slug: "fellowships" },
  { title: "Grants", detail: "Funding for projects, ideas and research.", icon: "＋", slug: "grants" },
  { title: "Competitions", detail: "Challenges, awards, contests and prizes.", icon: "◎", slug: "competitions" },
  { title: "Research", detail: "Research calls, academic programmes and collaboration.", icon: "⌕", slug: "research" },
  { title: "Volunteering", detail: "Community projects and ways to contribute.", icon: "♡", slug: "volunteering" },
];

const h = React.createElement;

function Header() {
  return h("header", { className: "site-header" },
    h("div", { className: "container header-inner" },
      h("a", { className: "brand", href: "#top", "aria-label": "RAHGO home" },
        h("span", { className: "brand-mark" }, "R"),
        h("span", null, "RAHGO", h("small", null, "OPPORTUNITY DISCOVERY"))
      ),
      h("nav", { className: "site-nav", "aria-label": "Main navigation" },
        h("ul", null,
          h("li", null, h("a", { href: "#explore" }, "Explore")),
          h("li", null, h("a", { href: "#how-it-works" }, "How it works")),
          h("li", null, h("a", { href: "#trust" }, "Our approach"))
        )
      ),
      h("a", { className: "nav-cta", href: "#explore" }, "Explore opportunities")
    )
  );
}

function Footer() {
  return h("footer", { className: "site-footer" },
    h("div", { className: "container" },
      h("div", { className: "footer-grid" },
        h("div", null,
          h("a", { className: "brand", href: "#top" },
            h("span", { className: "brand-mark" }, "R"),
            h("span", null, "RAHGO")
          ),
          h("p", null, "One Search. A World of Opportunities."),
          h("p", null, "Discover opportunities, review their original sources, and apply with the provider.")
        ),
        h("div", null,
          h("h3", null, "Discover"),
          h("ul", null,
            h("li", null, h("a", { href: "#explore" }, "All categories")),
            h("li", null, h("a", { href: "#scholarships" }, "Scholarships")),
            h("li", null, h("a", { href: "#jobs" }, "Jobs")),
            h("li", null, h("a", { href: "#internships" }, "Internships"))
          )
        ),
        h("div", null,
          h("h3", null, "RAHGO"),
          h("ul", null,
            h("li", null, h("a", { href: "#how-it-works" }, "How it works")),
            h("li", null, h("a", { href: "#trust" }, "Trust and verification")),
            h("li", null, h("a", { href: "mailto:hello@rahgo.com" }, "Contact"))
          )
        )
      ),
      h("div", { className: "footer-note" },
        h("span", null, "© 2026 RAHGO. Opportunity discovery for everyone."),
        h("span", null, "Early development preview — live listings are not connected.")
      )
    )
  );
}

function CategoryCard({ item }: { item: Category }) {
  return h("a", {
      className: "card",
      href: "#live-opportunities",
      id: item.slug,
      "aria-label": "Explore " + item.title
    },
    h("span", { className: "card-icon", "aria-hidden": "true" }, item.icon),
    h("h3", null, item.title),
    h("p", null, item.detail),
    h("span", { className: "card-meta" }, "Explore category →")
  );
}

export default function HomePage() {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All categories");

  const visibleCategories = categories.filter((item) => {
    const matchesText =
      item.title.toLowerCase().includes(query.toLowerCase()) ||
      item.detail.toLowerCase().includes(query.toLowerCase());
    const matchesCategory = category === "All categories" || item.title === category;
    return matchesText && matchesCategory;
  });

  return h(React.Fragment, null,
    h("a", { className: "skip-link", href: "#main-content" }, "Skip to content"),
    h("div", { id: "top" }),
    h(Header),
    h("main", { id: "main-content" },
      h("section", { className: "hero" },
        h("div", { className: "container hero-grid" },
          h("div", null,
            h("p", { className: "eyebrow" }, "A world of possibilities, in one place"),
            h("h1", null, "One Search. A World of ", h("em", null, "Opportunities.")),
            h("p", { className: "lede" },
              "Find opportunities for learning, work, funding and growth. Explore by category, understand the source, and apply directly with the provider."
            ),
            h("div", { className: "search-panel", id: "explore" },
              h("div", { className: "search-row" },
                h("div", { className: "search-field" },
                  h("label", { htmlFor: "rahgo-query" }, "What are you looking for?"),
                  h("input", {
                    id: "rahgo-query",
                    type: "search",
                    placeholder: "Try scholarships, design, research...",
                    value: query,
                    onChange: (event: React.ChangeEvent&lt;HTMLInputElement&gt;) =&gt; setQuery(event.target.value)
                  })
                ),
                h("div", { className: "search-field" },
                  h("label", { htmlFor: "rahgo-category" }, "Opportunity type"),
                  h("select", {
                    id: "rahgo-category",
                    value: category,
                    onChange: (event: React.ChangeEvent&lt;HTMLSelectElement&gt;) =&gt; setCategory(event.target.value)
                  },
                    h("option", { value: "All categories" }, "All categories"),
                    ...categories.map((item) =&gt; h("option", { key: item.slug, value: item.title }, item.title))
                  )
                ),
                h("div", { className: "search-actions" },
                  h("a", { className: "btn", href: "#categories" }, "Find opportunities →")
                )
              ),
              h("ul", { className: "chips", "aria-label": "Popular categories" },
                ...["Scholarships", "Jobs", "Internships", "Grants"].map((name) =&gt;
                  h("li", { key: name },
                    h("button", {
                      className: "chip",
                      type: "button",
                      onClick: () =&gt; setCategory(name),
                      style: { cursor: "pointer", font: "inherit" }
                    }, name)
                  )
                )
              )
            ),
            h("p", { style: { color: "#c7d6e4", fontSize: "0.9rem", marginTop: "14px" } },
              "RAHGO is being built. Live opportunity listings and source verification are not connected yet."
            )
          )
        )
      ),
      h("section", { className: "section", id: "categories" },
        h("div", { className: "container" },
          h("div", { className: "section-head" },
            h("div", null,
              h("h2", null, "Explore by opportunity type"),
              h("p", null, "Choose a path and discover the kinds of opportunities RAHGO is designed to bring together.")
            )
          ),
          h("div", { className: "results" },
            ...(visibleCategories.length
              ? visibleCategories.map((item) =&gt; h(CategoryCard, { key: item.slug, item }))
              : [h("p", { key: "empty", className: "demo-note" }, "No category matches that search. Try another word or choose All categories.")])
          )
        )
      ),
      h("section", { className: "section alt", id: "live-opportunities" },
        h("div", { className: "container" },
          h("div", { className: "section-head" },
            h("div", null,
              h("h2", null, "Opportunity discovery, built around trust"),
              h("p", null, "The next step is connecting real provider sources. We will not present invented listings as genuine opportunities.")
            )
          ),
          h("div", { className: "demo-note" },
            h("strong", null, "Early development preview. "),
            "Live opportunity records, deadlines and provider links have not been connected. This area will display real listings only after source data is integrated and checked."
          ),
          h("div", { className: "cta-band" },
            h("div", null,
              h("h2", null, "A clearer way to find your next step"),
              h("p", null, "Search, compare the details that matter, then continue to the original provider.")
            ),
            h("a", { className: "btn", href: "#how-it-works" }, "See how it works")
          )
        )
      ),
      h("section", { className: "section", id: "how-it-works" },
        h("div", { className: "container" },
          h("div", { className: "section-head" },
            h("div", null,
              h("h2", null, "How RAHGO works"),
              h("p", null, "A simple discovery journey, with the original provider kept at the centre.")
            )
          ),
          h("div", { className: "steps" },
            h("article", { className: "step" },
              h("span", null, "01"),
              h("h3", null, "Discover"),
              h("p", null, "Search across opportunity types, subjects, countries and eligibility as data becomes available.")
            ),
            h("article", { className: "step" },
              h("span", null, "02"),
              h("h3", null, "Check the source"),
              h("p", null, "Review the provider page, eligibility conditions, deadline and the details that have actually been checked.")
            ),
            h("article", { className: "step" },
              h("span", null, "03"),
              h("h3", null, "Apply with the provider"),
              h("p", null, "Continue to the original organization or application portal. RAHGO is a discovery platform, not the opportunity provider.")
            )
          )
        )
      ),
      h("section", { className: "section alt", id: "trust" },
        h("div", { className: "container" },
          h("div", { className: "section-head" },
            h("div", null,
              h("h2", null, "Trust should be visible"),
              h("p", null, "A badge alone is not a guarantee. RAHGO is designed to show the evidence behind each check.")
            )
          ),
          h("div", { className: "grid" },
            h("article", { className: "card" },
              h("span", { className: "card-icon" }, "01"),
              h("h3", null, "Original source"),
              h("p", null, "Show the official provider website and the source page used for the listing.")
            ),
            h("article", { className: "card" },
              h("span", { className: "card-icon" }, "02"),
              h("h3", null, "Details reviewed"),
              h("p", null, "Explain which requirements, eligibility details and application information were reviewed.")
            ),
            h("article", { className: "card" },
              h("span", { className: "card-icon" }, "03"),
              h("h3", null, "Deadline checked"),
              h("p", null, "Display when a deadline was last checked and flag information that needs rechecking.")
            )
          )
        )
      ),
      h("section", { className: "section" },
        h("div", { className: "container cta-band" },
          h("div", null,
            h("h2", null, "One search can open many doors."),
            h("p", null, "RAHGO aims to make opportunity discovery clearer, more useful and more transparent.")
          ),
          h("a", { className: "btn", href: "#top" }, "Back to top ↑")
        )
      )
    ),
    h(Footer)
  );
}

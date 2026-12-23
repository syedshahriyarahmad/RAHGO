import Link from "next/link";
import { ArrowUpRight, Globe2, Menu } from "lucide-react";
import { LanguageSelect } from "@/components/language-select";

function BrandMark() {
  return (
    <span className="brand-symbol rahgo-brand-mark" aria-hidden="true">
      <svg viewBox="0 0 64 64" role="img">
        <defs>
          <linearGradient id="rahgo-orbit" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#20d6d0" />
            <stop offset="1" stopColor="#1764e8" />
          </linearGradient>
        </defs>
        <path d="M9 39c3-13 17-22 31-20 7 1 12 5 15 10-8-4-17-4-25 0-8 4-13 11-14 20-5-2-8-5-7-10Z" fill="url(#rahgo-orbit)" />
        <path d="M13 45c8 8 22 9 33 1 5-4 8-9 9-15 3 13-5 26-18 30-12 4-25-2-30-12Z" fill="#0d55bd" />
        <path d="M8 17 31 7l25 9-24 11L8 17Z" fill="#102b63" />
        <path d="m19 22 13 6 14-6-2 9c-8 6-17 6-24 0l-1-9Z" fill="#fff" />
        <path d="M53 17v11" stroke="#102b63" strokeWidth="2.5" strokeLinecap="round" />
        <circle cx="53" cy="30" r="2.5" fill="#18b9d1" />
      </svg>
    </span>
  );
}



export function SiteHeader() {
  return (
    <header className="site-header rahgo-header">
      <div className="container nav-inner">
        <Link className="brand" href="/" aria-label="RAHGO home">
          <BrandMark />
          <span className="brand-word">RAHGO<small>ONE SEARCH · GLOBAL OPPORTUNITIES</small></span>
        </Link>

        <nav className="nav-links" aria-label="Main navigation">
          <Link href="/">Home</Link>
          <Link href="/explore">Explore</Link>
          <Link href="/study-abroad">Study Abroad</Link>
          <Link href="/jobs">Jobs</Link>
          <Link href="/internships">Internships</Link>
          <details className="rahgo-nav-more">
            <summary>More</summary>
            <div className="rahgo-nav-more-menu">
              <Link href="/scholarships">Scholarships</Link>
              <Link href="/universities">Universities</Link>
              <Link href="/research">Research</Link>
              <Link href="/fellowships">Fellowships &amp; grants</Link>
              <Link href="/countries">Countries</Link>
              <Link href="/organizations">Organizations</Link>
            </div>
          </details>
        </nav>

        <div className="nav-actions">
          <LanguageSelect />
          <Link className="login-link" href="/login">Log in</Link>
          <Link className="nav-button" href="/register">Sign up <ArrowUpRight size={16} /></Link>
        </div>
        <details className="rahgo-mobile-menu">
          <summary aria-label="Open navigation menu"><Menu size={20} /><span>Menu</span></summary>
          <nav aria-label="Mobile navigation">
            <Link href="/">Home</Link><Link href="/explore">Explore</Link>
            <Link href="/study-abroad">Study Abroad</Link><Link href="/scholarships">Scholarships</Link>
            <Link href="/university-admissions">Admissions</Link><Link href="/jobs">Jobs</Link>
            <Link href="/internships">Internships</Link><Link href="/research">Research</Link>
            <Link href="/fellowships">Fellowships &amp; grants</Link><Link href="/organizations">Organizations</Link>
            <Link href="/countries">Countries</Link>
          </nav>
        </details>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="site-footer rahgo-footer">
      <div className="container rahgo-footer-main">
        <div className="rahgo-footer-brand">
          <Link className="brand" href="/" aria-label="RAHGO home">
            <BrandMark />
            <span className="brand-word">RAHGO<small>ONE SEARCH · GLOBAL OPPORTUNITIES</small></span>
          </Link>
          <p>One Search. A World of Opportunities.</p>
          <small>Discover opportunities and continue through the original provider.</small>
        </div>

        <div className="rahgo-footer-column">
          <h2>Explore</h2>
          <Link href="/explore">All categories</Link>
          <Link href="/scholarships">Scholarships</Link>
          <Link href="/university-admissions">University admissions</Link>
          <Link href="/universities">Universities</Link>
          <Link href="/countries">Countries</Link>
          <Link href="/pakistan-jobs">Pakistan jobs</Link>
          <Link href="/international-jobs">International jobs</Link>
          <Link href="/pakistan-internships">Pakistan internships</Link>
          <Link href="/international-internships">International internships</Link>
          <Link href="/remote-internships">Remote internships</Link>
          <Link href="/remote-jobs">Remote opportunities</Link>
          <Link href="/fellowships">Fellowships</Link>
          <Link href="/grants">Grants</Link>
          <Link href="/research">Research</Link>
          <Link href="/competitions">Competitions</Link>
          <Link href="/conferences">Conferences</Link>
          <Link href="/volunteering">Volunteering</Link>
          <Link href="/courses">Courses</Link>
          <Link href="/exchange-programmes">Exchange programmes</Link>
        </div>

        <div className="rahgo-footer-column">
          <h2>About</h2>
          <Link href="/about">About RAHGO</Link>
          <Link href="/how-it-works">How it works</Link>
          <Link href="/organizations">Organizations</Link>
        </div>

        <div className="rahgo-footer-column">
          <h2>Help & policies</h2>
          <Link href="/help">Help centre</Link>
          <Link href="/contact">Contact</Link>
          <Link href="/privacy">Privacy</Link>
          <Link href="/terms">Terms</Link>
        </div>
      </div>

      <div className="container rahgo-footer-bottom">
        <span>© 2026 RAHGO. One Search. A World of Opportunities.</span>
        <LanguageSelect />
      </div>
    </footer>
  );
}

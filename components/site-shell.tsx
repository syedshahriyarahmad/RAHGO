import Link from "next/link";
import { ArrowUpRight, Globe2, Menu } from "lucide-react";

function BrandMark() {
  return (
    <span className="brand-symbol" aria-hidden="true">
      <Globe2 size={23} strokeWidth={1.7} />
      <i />
    </span>
  );
}

function LanguageSelect() {
  return (
    <label className="language-control">
      <Globe2 size={15} aria-hidden="true" />
      <span className="visually-hidden">Select language</span>
      <select aria-label="Select language" defaultValue="en">
        <option value="en">EN</option>
        <option value="ur" disabled>UR · coming soon</option>
        <option value="ar" disabled>AR · coming soon</option>
      </select>
    </label>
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

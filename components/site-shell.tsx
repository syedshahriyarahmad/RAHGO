import Link from "next/link";
import { ArrowUpRight, Globe2 } from "lucide-react";

function BrandMark() {
  return (
    <span className="brand-symbol" aria-hidden="true">
      <Globe2 size={23} strokeWidth={1.7} />
      <i />
    </span>
  );
}

export function SiteHeader() {
  return (
    <header className="site-header">
      <div className="container nav-inner">
        <Link className="brand" href="/" aria-label="RAHGO home">
          <BrandMark />
          <span className="brand-word">RAHGO<small>ONE SEARCH · GLOBAL OPPORTUNITIES</small></span>
        </Link>

        <nav className="nav-links" aria-label="Main navigation">
          <Link href="/explore">Explore</Link>
          <Link href="/#categories">Categories</Link>
          <Link href="/how-it-works">How it works</Link>
          <Link href="/organizations">For organizations</Link>
        </nav>

        <div className="nav-actions">
          <label className="language-control">
            <Globe2 size={15} aria-hidden="true" />
            <span className="visually-hidden">Select language</span>
            <select aria-label="Select language" defaultValue="en">
              <option value="en">EN</option>
              <option value="ur" disabled>UR · coming soon</option>
              <option value="ar" disabled>AR · coming soon</option>
            </select>
          </label>
          <Link className="login-link" href="/login">Log in</Link>
          <Link className="nav-button" href="/register">Sign up <ArrowUpRight size={16} /></Link>
        </div>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="container footer-main">
        <div className="footer-brand">
          <Link className="brand" href="/" aria-label="RAHGO home">
            <BrandMark />
            <span className="brand-word">RAHGO<small>ONE SEARCH · GLOBAL OPPORTUNITIES</small></span>
          </Link>
          <p>One Search. A World of Opportunities.</p>
          <p className="footer-disclaimer">
            Discover opportunities, understand the requirements and follow the original provider's application route.
          </p>
        </div>

        <div className="footer-column">
          <h2>Discover</h2>
          <Link href="/explore">Explore all</Link>
          <Link href="/jobs">Jobs</Link>
          <Link href="/scholarships">Scholarships</Link>
          <Link href="/internships">Internships</Link>
          <Link href="/remote-jobs">Remote jobs</Link>
        </div>

        <div className="footer-column">
          <h2>Learn and connect</h2>
          <Link href="/how-it-works">How it works</Link>
          <Link href="/guides">Career guides</Link>
          <Link href="/about">About RAHGO</Link>
          <Link href="/organizations">For organizations</Link>
          <Link href="/contact">Contact</Link>
          <Link href="/help">Help centre</Link>
        </div>

        <div className="footer-column">
          <h2>Policies</h2>
          <Link href="/privacy">Privacy</Link>
          <Link href="/terms">Terms</Link>
          <Link href="/cookies">Cookies</Link>
          <Link href="/refund-policy">Refund policy</Link>
          <Link href="/verification-policy">Verification</Link>
          <Link href="/advertising-policy">Advertising</Link>
          <Link href="/accessibility">Accessibility</Link>
        </div>
      </div>

      <div className="container footer-bottom">
        <span>© 2026 RAHGO. One Search. A World of Opportunities.</span>
        <span>Early preview · Live opportunity records and account services are not connected yet.</span>
      </div>
    </footer>
  );
}

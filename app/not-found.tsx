import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { SiteFooter, SiteHeader } from "@/components/site-shell";

export default function NotFound() {
  return (
    <div className="route-page">
      <SiteHeader />
      <main className="route-main">
        <section className="route-hero">
          <div className="container">
            <div className="route-kicker">404 · PAGE NOT FOUND</div>
            <h1>This page is not available.</h1>
            <p>The address may be incorrect, or the page may not have been published. You can return to discovery or go back to the homepage.</p>
            <div className="route-actions">
              <Link className="primary-button" href="/explore">Explore opportunities <ArrowRight size={16} /></Link>
              <Link className="secondary-button" href="/">Go to homepage</Link>
            </div>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}

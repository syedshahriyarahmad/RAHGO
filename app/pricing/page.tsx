import Link from "next/link";
import { ArrowRight, Check, Clock3, ShieldCheck, Sparkles } from "lucide-react";
import { SiteFooter, SiteHeader } from "@/components/site-shell";

const studentPlans = [
  { name: "Free", price: "Rs. 0", period: "always", description: "The essential RAHGO experience.", features: ["Search public opportunities", "Open official application links", "Create a student account", "Save opportunities", "Basic application tracker", "Basic profile"], featured: false },
  { name: "RAHGO Plus", price: "Rs. 499", period: "per month · proposed", description: "More tools for organizing your opportunity search.", features: ["Advanced opportunity filters", "Personalized matching", "Deadline reminders", "Application readiness checklist", "University comparison", "Limited monthly AI assistant access", "Additional document organization"], featured: true },
  { name: "RAHGO Ultra Plus", price: "Rs. 999", period: "per month · proposed", description: "More support for a complete study and career journey.", features: ["Everything proposed in Plus", "Higher monthly AI assistant allowance", "Advanced application planning", "CV and motivation-letter feedback", "Multiple CV versions", "Application progress analytics", "Priority support"], featured: false },
];

const services = [
  ["CV review", "Rs. 500"],
  ["Professional CV formatting", "Rs. 1,000"],
  ["Motivation letter review", "Rs. 700"],
  ["Application document review", "Rs. 1,000"],
  ["Interview preparation session", "Rs. 1,500"],
  ["Complete application guidance", "Rs. 2,500"],
];

const organizationPlans = [
  ["Basic", "Free", "Organization profile and limited submissions"],
  ["Standard", "Rs. 4,999/month", "More listings, team members and basic analytics"],
  ["Professional", "Rs. 9,999/month", "Advanced analytics and listing management"],
  ["Enterprise", "Custom", "Agreed team access, integrations and support"],
];

function SectionHeading({ eyebrow, title, description }: { eyebrow: string; title: string; description: string }) {
  return (
    <div className="pricing-section-heading">
      <p>{eyebrow}</p>
      <h2>{title}</h2>
      <p>{description}</p>
    </div>
  );
}

export default function PricingPage() {
  return (
    <>
      <SiteHeader />
      <main className="pricing-page">
        <section className="pricing-hero">
          <div className="pricing-hero-inner">
            <span className="pricing-kicker"><Sparkles size={14} /> FREE-FIRST · OPTIONAL EXTRAS</span>
            <h1>Simple plans. More room to grow.</h1>
            <p>Search opportunities and follow official application links for free. Optional premium tools and career services are proposed for a later release.</p>
            <div className="pricing-hero-actions">
              <Link href="/explore" className="pricing-action pricing-action-light">Explore for free <ArrowRight size={16} /></Link>
              <Link href="/contact" className="pricing-action pricing-action-outline">Ask a question</Link>
            </div>
          </div>
        </section>

        <section className="pricing-section">
          <div className="pricing-container">
            <SectionHeading eyebrow="Student membership · proposed" title="Start free. Add tools only if you need them." description="The prices below are planning examples supplied for product design. They are not approved offers, and no plan can currently be purchased or activated." />
            <div className="pricing-plan-grid">
              {studentPlans.map((plan) => (
                <article key={plan.name} className={`pricing-plan-card${plan.featured ? " is-featured" : ""}`}>
                  {plan.featured && <span className="pricing-popular">Proposed popular plan</span>}
                  <h3>{plan.name}</h3>
                  <p className="pricing-plan-description">{plan.description}</p>
                  <p className="pricing-plan-price">{plan.price}<small>{plan.period}</small></p>
                  <ul className="pricing-plan-features">
                    {plan.features.map((feature) => <li key={feature}><Check size={16} />{feature}</li>)}
                  </ul>
                  <p className="pricing-plan-status"><Clock3 size={14} className="inline" /> {plan.name === "Free" ? "Free access · no checkout" : "Coming later · checkout disabled"}</p>
                </article>
              ))}
            </div>
            <p className="pricing-disclaimer">Taxes, renewal terms, quarterly/yearly billing and final prices are not yet configured. Free discovery and official application links will remain available without a subscription.</p>
          </div>
        </section>

        <section className="pricing-section pricing-section-white">
          <div className="pricing-container">
            <SectionHeading eyebrow="One-time services · proposed" title="Choose help only when you need it" description="These are possible service packages, not active orders. Each service will need a confirmed scope, delivery time, revision policy and refund terms before sale." />
            <div className="pricing-service-table">
              <div className="pricing-service-row pricing-service-head"><span>Career service</span><span>Indicative price</span></div>
              {services.map(([name, price]) => <div key={name} className="pricing-service-row"><span>{name}</span><strong className="pricing-service-price">{price}</strong></div>)}
            </div>
          </div>
        </section>

        <section className="pricing-section">
          <div className="pricing-container">
            <SectionHeading eyebrow="Organization plans · proposed" title="Tools for universities, employers and providers" description="Organizations may receive additional listing, team and analytics tools. Every submitted opportunity will still go through RAHGO's verification and approval process." />
            <div className="pricing-org-grid">
              {organizationPlans.map(([name, price, description]) => (
                <article key={name} className="pricing-org-card">
                  <h3>{name}</h3><strong>{price}</strong><p>{description}</p>
                </article>
              ))}
            </div>
            <div className="pricing-trust-note"><ShieldCheck size={19} /> <span>Payment never buys verification or automatic publication. Paid promotions, if introduced, will be clearly marked Featured or Sponsored.</span></div>
          </div>
        </section>

        <section className="pricing-closing">
          <div className="pricing-container">
            <h2>No payment is required to discover opportunities.</h2>
            <p>Checkout, subscriptions, refunds and automatic membership activation are not enabled yet. RAHGO will announce any paid service only after provider, security and policy checks are complete.</p>
            <Link href="/explore" className="pricing-action">Continue exploring <ArrowRight size={16} /></Link>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}

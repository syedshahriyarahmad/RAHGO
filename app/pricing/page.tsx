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
  return <div className="mx-auto mb-8 max-w-2xl text-center"><p className="mb-2 text-xs font-bold uppercase tracking-[0.2em] text-cyan-700">{eyebrow}</p><h2 className="text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">{title}</h2><p className="mt-3 text-sm leading-6 text-slate-600">{description}</p></div>;
}

export default function PricingPage() {
  return (
    <>
      <SiteHeader />
      <main className="min-h-screen bg-slate-50 text-slate-900">
        <section className="relative overflow-hidden bg-gradient-to-br from-slate-950 via-blue-950 to-cyan-900 px-5 py-20 text-white sm:py-24">
          <div className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-cyan-400/20 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-32 -left-20 h-80 w-80 rounded-full bg-blue-500/20 blur-3xl" />
          <div className="relative mx-auto max-w-5xl text-center">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-4 py-2 text-xs font-semibold tracking-wide text-cyan-100"><Sparkles size={14} /> FREE-FIRST · OPTIONAL EXTRAS</span>
            <h1 className="mt-6 text-4xl font-bold tracking-tight sm:text-6xl">Simple plans. More room to grow.</h1>
            <p className="mx-auto mt-5 max-w-2xl text-base leading-7 text-blue-100 sm:text-lg">Search opportunities and follow official application links for free. Optional premium tools and career services are proposed for a later release.</p>
            <div className="mt-8 flex flex-wrap justify-center gap-3"><Link href="/explore" className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-bold text-blue-950 transition hover:bg-cyan-50">Explore for free <ArrowRight size={16} /></Link><Link href="/contact" className="inline-flex items-center gap-2 rounded-xl border border-white/30 px-5 py-3 text-sm font-semibold text-white transition hover:bg-white/10">Ask a question</Link></div>
          </div>
        </section>

        <section className="mx-auto max-w-7xl px-5 py-16">
          <SectionHeading eyebrow="Student membership · proposed" title="Start free. Add tools only if you need them." description="The prices below are planning examples supplied for product design. They are not approved offers, and no plan can currently be purchased or activated." />
          <div className="grid gap-5 lg:grid-cols-3">
            {studentPlans.map((plan) => <article key={plan.name} className={`relative flex flex-col rounded-3xl border p-7 shadow-sm ${plan.featured ? "border-cyan-500 bg-white ring-2 ring-cyan-100" : "border-slate-200 bg-white"}`}>
              {plan.featured && <span className="absolute -top-3 left-6 rounded-full bg-cyan-700 px-3 py-1 text-xs font-bold text-white">Proposed popular plan</span>}
              <h3 className="text-xl font-bold">{plan.name}</h3><p className="mt-2 min-h-10 text-sm text-slate-600">{plan.description}</p>
              <p className="mt-6 text-3xl font-extrabold tracking-tight">{plan.price}<span className="ml-2 text-xs font-medium text-slate-500">{plan.period}</span></p>
              <ul className="mt-6 flex-1 space-y-3">{plan.features.map((feature) => <li key={feature} className="flex gap-2 text-sm text-slate-700"><Check size={17} className="mt-0.5 shrink-0 text-emerald-600" />{feature}</li>)}</ul>
              <p className="mt-7 rounded-xl bg-slate-100 px-4 py-3 text-center text-sm font-semibold text-slate-600"><Clock3 className="mr-1 inline" size={15} /> {plan.name === "Free" ? "Free access · no checkout" : "Coming later · checkout disabled"}</p>
            </article>)}
          </div>
          <p className="mt-5 text-center text-xs leading-5 text-slate-500">Taxes, renewal terms, quarterly/yearly billing and final prices are not yet configured. Free discovery and official application links will remain available without a subscription.</p>
        </section>

        <section className="bg-white px-5 py-16">
          <div className="mx-auto max-w-6xl">
            <SectionHeading eyebrow="One-time services · proposed" title="Choose help only when you need it" description="These are possible service packages, not active orders. Each service will need a confirmed scope, delivery time, revision policy and refund terms before sale." />
            <div className="overflow-hidden rounded-2xl border border-slate-200"><div className="grid grid-cols-[1fr_auto] bg-slate-100 px-5 py-3 text-xs font-bold uppercase tracking-wide text-slate-600"><span>Career service</span><span>Indicative price</span></div>{services.map(([name, price]) => <div key={name} className="grid grid-cols-[1fr_auto] gap-4 border-t border-slate-100 px-5 py-4 text-sm"><span className="font-medium text-slate-800">{name}</span><span className="font-bold tabular-nums text-slate-950">{price}</span></div>)}</div>
          </div>
        </section>

        <section className="mx-auto max-w-7xl px-5 py-16">
          <SectionHeading eyebrow="Organization plans · proposed" title="Tools for universities, employers and providers" description="Organizations may receive additional listing, team and analytics tools. Every submitted opportunity will still go through RAHGO's verification and approval process." />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{organizationPlans.map(([name, price, description]) => <article key={name} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"><h3 className="font-bold">{name}</h3><p className="mt-3 text-2xl font-extrabold">{price}</p><p className="mt-3 text-sm leading-6 text-slate-600">{description}</p></article>)}</div>
          <div className="mt-6 rounded-2xl border border-blue-100 bg-blue-50 p-5 text-sm leading-6 text-blue-950"><ShieldCheck className="mr-2 inline" size={18} /> Payment never buys verification or automatic publication. Paid promotions, if introduced, will be clearly marked Featured or Sponsored.</div>
        </section>

        <section className="bg-slate-950 px-5 py-14 text-center text-white"><h2 className="text-2xl font-bold">No payment is required to discover opportunities.</h2><p className="mx-auto mt-3 max-w-2xl text-sm leading-6 text-slate-300">Checkout, subscriptions, refunds and automatic membership activation are not enabled yet. RAHGO will announce any paid service only after provider, security and policy checks are complete.</p><Link href="/explore" className="mt-6 inline-flex items-center gap-2 rounded-xl bg-cyan-400 px-5 py-3 text-sm font-bold text-slate-950 hover:bg-cyan-300">Continue exploring <ArrowRight size={16} /></Link></section>
      </main>
      <SiteFooter />
    </>
  );
}

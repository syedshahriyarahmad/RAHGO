"use client";

import { fetchWithNetworkDiagnostics } from "@/lib/rahgo-network";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, CalendarDays, GraduationCap, RefreshCw, Search } from "lucide-react";

type CategoryCount = { slug: string; name: string; discovered_count: number; opportunity_count: number; pending_review_count: number };
type Opportunity = {
  id: string; slug: string; title: string; kind: string; provider_name: string | null;
  country_code: string | null; location_text: string | null; deadline: string | null;
  deadline_timezone: string | null; verification_status: string;
};

const base = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "") || "";
const publicKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || "";

async function readTable<T>(table: string, query: string, signal: AbortSignal): Promise<T[]> {
  if (!base || !publicKey) throw new Error("Supabase public connection is not configured.");
  const response = await fetchWithNetworkDiagnostics(base + "/rest/v1/" + table + "?" + query, {
    headers: { apikey: publicKey, Authorization: "Bearer " + publicKey, Accept: "application/json" },
    cache: "no-store", signal
  });
  if (!response.ok) throw new Error("Database returned HTTP " + response.status + ".");
  return response.json() as Promise<T[]>;
}

export function CatalogHomeFeed() {
  const [categories, setCategories] = useState<CategoryCount[]>([]);
  const [items, setItems] = useState<Opportunity[]>([]);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    Promise.all([
      readTable<CategoryCount>("catalog_public_counts", "select=slug,name,discovered_count,opportunity_count,pending_review_count&order=name.asc", controller.signal),
      readTable<Opportunity>("catalog_public_discovery", "select=id,slug,title,kind,provider_name,country_code,location_text,deadline,deadline_timezone,verification_status&order=deadline.asc.nullslast&limit=4", controller.signal)
    ]).then(([categoryRows, opportunityRows]) => {
      setCategories(categoryRows); setItems(opportunityRows); setStatus("ready");
    }).catch((reason: unknown) => {
      if (reason instanceof Error && reason.name === "AbortError") return;
      setError(reason instanceof Error ? reason.message : "Could not load catalog data.");
      setStatus("error");
    });
    return () => controller.abort();
  }, []);

  if (status === "loading") return <div className="rahgo-feed-message"><RefreshCw size={17} className="rahgo-feed-spin"/> Loading live RAHGO database…</div>;
  if (status === "error") return <div className="rahgo-feed-message error"><Search size={18}/><div><strong>Live catalog connection needs attention.</strong><p>{error}</p></div></div>;

  return <div className="rahgo-live-feed" aria-live="polite">
    <div className="rahgo-feed-toolbar"><strong>Live opportunity database</strong><span>Live totals from the connected database</span></div>
    <div className="rahgo-category-grid">
      {categories.map(category => <Link key={category.slug} href={"/" + category.slug} className="rahgo-category-card">
        <span className="rahgo-category-icon blue"><GraduationCap size={21}/></span>
        <span className="rahgo-category-name">{category.name}<small>{Number(category.opportunity_count).toLocaleString()} verified opportunities available</small></span>
        <ArrowUpRight size={16} className="rahgo-category-arrow"/>
      </Link>)}
    </div>
    <div className="rahgo-feed-toolbar"><strong>Latest approved opportunities</strong><span>{items.length} shown</span></div>
    {!items.length ? <div className="rahgo-feed-message"><Search size={18}/><div><strong>No opportunities have been approved for public display yet.</strong><p>New listings appear here only after an administrator verifies and approves them. RAHGO does not publish unreviewed opportunities.</p></div></div> :
      items.map(item => <article className="rahgo-live-card" key={item.id}>
        <div className="rahgo-live-card-icon"><GraduationCap size={20}/></div>
        <div className="rahgo-live-card-body">
          <div className="rahgo-live-card-meta"><span>{item.kind}</span>{item.verification_status === "verified" && <span className="rahgo-live-verified">Evidence checked</span>}</div>
          <h3>{item.title}</h3><div className="rahgo-live-provider">Provider: {item.provider_name || "Official provider"}</div>
          <div className="rahgo-live-facts">{item.country_code && <span>{item.country_code}</span>}{item.location_text && <span>{item.location_text}</span>}{item.deadline && <span><CalendarDays size={13}/>Deadline: {new Intl.DateTimeFormat("en",{dateStyle:"medium",timeStyle:"short",...(item.deadline_timezone?{timeZone:item.deadline_timezone}:{})}).format(new Date(item.deadline))}</span>}</div>
          <div className="rahgo-live-card-links"><Link href={"/opportunity/"+item.slug}>View details <ArrowUpRight size={13}/></Link></div>
        </div>
      </article>)
    }
  </div>;
}

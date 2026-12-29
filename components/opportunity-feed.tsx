"use client";

import { fetchWithNetworkDiagnostics } from "@/lib/rahgo-network";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ArrowUpRight, Bookmark, Building2, CalendarDays, CircleAlert, ExternalLink, GraduationCap, MapPin, RefreshCw, Search, ShieldCheck } from "lucide-react";

type Opportunity = {
  id: string;
  title: string;
  provider_name?: string | null;
  slug: string;
  kind: string;
  subcategory?: string | null;
  status?: string;
  country_code?: string | null;
  city?: string | null;
  location_text?: string | null;
  description?: string | null;
  eligibility_summary?: string | null;
  degree_level?: string | null;
  field_of_study?: string[] | null;
  eligible_nationalities?: string[] | null;
  eligibility_rules?: Record<string, unknown> | null;
  benefits?: string[] | null;
  required_documents?: string[] | null;
  required_skills?: string[] | null;
  minimum_gpa?: string | null;
  minimum_percentage?: number | string | null;
  maximum_age?: number | null;
  ielts_requirement?: string | null;
  ielts_not_required?: boolean | null;
  ielts_evidence_url?: string | null;
  toefl_requirement?: string | null;
  alternative_english_proof?: string | null;
  entrance_exam?: string | null;
  entrance_exam_required?: boolean | null;
  entrance_exam_evidence_url?: string | null;
  english_taught?: boolean | null;
  funding_type?: string | null;
  tuition_coverage?: string | null;
  tuition_fee_amount?: number | string | null;
  tuition_fee_currency?: string | null;
  application_fee_status?: string;
  application_fee_amount?: number | string | null;
  application_fee_currency?: string | null;
  compensation_status?: string;
  salary_amount?: number | string | null;
  salary_currency?: string | null;
  stipend_amount?: number | string | null;
  stipend_currency?: string | null;
  amount_frequency?: string | null;
  accommodation_support?: string | null;
  travel_support?: string | null;
  insurance_support?: string | null;
  duration_text?: string | null;
  working_hours?: string | null;
  employment_type?: string | null;
  work_arrangement?: string | null;
  visa_sponsorship?: boolean | null;
  work_permit_information?: string | null;
  certificate_available?: boolean | null;
  language_of_opportunity?: string[] | null;
  opening_date?: string | null;
  deadline?: string | null;
  deadline_timezone?: string | null;
  event_start?: string | null;
  event_end?: string | null;
  official_url: string;
  application_url?: string | null;
  original_source_url: string;
  last_checked_at?: string | null;
  last_verified_at?: string | null;
  verification_status: string;
};

type PageResponse<T> = { items: T[]; total: number; page: number; page_size: number };

function apiUrl(path: string) {
  const base = (process.env.NEXT_PUBLIC_RAHGO_API_URL || "").replace(/\/$/, "");
  return base ? base + path : "";
}


type CatalogOpportunity = {
  id: string; slug: string; title: string; kind: string; provider_name: string | null;
  country_code: string | null; location_text: string | null; description: string | null;
  eligibility_summary: string | null; benefits: string[] | null; deadline: string | null;
  deadline_timezone: string | null; official_url: string; source_url: string;
  verification_status: string; publication_status: string; last_checked_at: string | null;
};

function supabaseCatalogConfig() {
  return {
    base: (process.env.NEXT_PUBLIC_SUPABASE_URL || "").replace(/\/$/, ""),
    key: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || ""
  };
}

function mapCatalogOpportunity(row: CatalogOpportunity): Opportunity {
  return {
    id: row.id, slug: row.slug, title: row.title, kind: row.kind,
    provider_name: row.provider_name, country_code: row.country_code,
    location_text: row.location_text, description: row.description, eligibility_summary: row.eligibility_summary,
    benefits: row.benefits || [], deadline: row.deadline,
    deadline_timezone: row.deadline_timezone, official_url: row.official_url,
    original_source_url: row.source_url, verification_status: row.verification_status,
    status: row.publication_status
  };
}

async function fetchSupabaseCatalog(params: URLSearchParams, signal: AbortSignal): Promise<PageResponse<Opportunity>> {
  const { base, key } = supabaseCatalogConfig();
  if (!base || !key) throw new Error("Neither the RAHGO API nor its public catalog connection is configured.");
  const supportedFilters = new Set(["kind", "country", "exclude_country", "q", "city", "open_now", "closing_soon_days", "page", "page_size"]);
  if ([...params.keys()].some((key) => !supportedFilters.has(key))) {
    throw new Error("The public catalog cannot safely apply one or more requested filters yet.");
  }

  const query = new URLSearchParams({
    select: "id,slug,title,kind,provider_name,country_code,location_text,description,deadline,deadline_timezone,official_url,source_url,verification_status,publication_status,last_checked_at",
    order: "deadline.asc.nullslast"
  });
  const safeFilter = (value: string) => value.replace(/[(),.*\\%_"]/g, " ").replace(/\s+/g, " ").trim();
  const kind = safeFilter(params.get("kind") || "").toLowerCase();
  if (kind && /^[a-z_]+$/.test(kind)) query.set("kind", "eq." + kind);
  const page = Math.max(1, Number.parseInt(params.get("page") || "1", 10) || 1);
  const pageSize = Math.min(100, Math.max(1, Number.parseInt(params.get("page_size") || "20", 10) || 20));
  query.set("limit", String(pageSize));
  query.set("offset", String((page - 1) * pageSize));

  const andConditions: string[] = [];
  const country = (params.get("country") || "").toUpperCase();
  if (/^[A-Z]{2}$/.test(country)) andConditions.push("country_code.eq." + country);
  const excludedCountry = (params.get("exclude_country") || "").toUpperCase();
  if (/^[A-Z]{2}$/.test(excludedCountry)) andConditions.push("country_code.neq." + excludedCountry);

  const searchTerm = safeFilter(params.get("q") || "");
  if (searchTerm) {
    andConditions.push("or(title.ilike.*" + searchTerm + "*,provider_name.ilike.*" + searchTerm + "*,description.ilike.*" + searchTerm + "*,eligibility_summary.ilike.*" + searchTerm + "*)");
  }
  const city = safeFilter(params.get("city") || "");
  if (city) query.set("location_text", "ilike.*" + city + "*");

  const now = new Date();
  if (params.get("open_now") === "true") {
    andConditions.push("or(deadline.is.null,deadline.gte." + now.toISOString() + ")");
  }
  const closingSoonDays = Number.parseInt(params.get("closing_soon_days") || "", 10);
  if (Number.isInteger(closingSoonDays) && closingSoonDays >= 1 && closingSoonDays <= 90) {
    const closingAt = new Date(now.getTime() + closingSoonDays * 24 * 60 * 60 * 1000);
    andConditions.push("and(deadline.gte." + now.toISOString() + ",deadline.lte." + closingAt.toISOString() + ")");
  }
  if (andConditions.length) query.set("and", "(" + andConditions.join(",") + ")");

  const response = await fetchWithNetworkDiagnostics(base + "/rest/v1/catalog_public_discovery?" + query.toString(), {
    headers: { apikey: key, Authorization: "Bearer " + key, Accept: "application/json", Prefer: "count=exact" },
    cache: "no-store", signal
  });
  if (!response.ok) throw new Error("The public opportunity catalog returned HTTP " + response.status + ".");
  const rows = await response.json() as CatalogOpportunity[];
  const contentRange = response.headers.get("content-range") || "";
  const totalText = contentRange.split("/").pop() || "";
  const parsedTotal = Number.parseInt(totalText, 10);
  return {
    items: rows.map(mapCatalogOpportunity),
    total: Number.isFinite(parsedTotal) ? parsedTotal : rows.length,
    page,
    page_size: pageSize
  };
}

function prettyDate(value?: string | null, zone?: string | null) {
  if (!value) return "No deadline published";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  const options: Intl.DateTimeFormatOptions = zone ? { dateStyle: "medium", timeStyle: "short", timeZone: zone } : { dateStyle: "medium", timeZone: "UTC" };
  const formatted = new Intl.DateTimeFormat("en", options).format(date);
  return zone ? formatted + " (" + zone + ")" : formatted;
}


export function OpportunityActions({ item }: { item: Opportunity }) {
  const [message,setMessage]=useState("");
  const [busy,setBusy]=useState(false);
  const [needsLogin,setNeedsLogin]=useState(false);
  const base=(process.env.NEXT_PUBLIC_RAHGO_API_URL||"").replace(/\/$/,"");

  const send=async(path:string,body?:Record<string,unknown>)=>{
    if(!base){setMessage("Account service is not connected.");return;}
    setBusy(true);setMessage("");setNeedsLogin(false);
    try{
      const response=await fetchWithNetworkDiagnostics(base+path,{
        method:"POST",credentials:"include",
        headers:{"Content-Type":"application/json","Accept":"application/json"},
        ...(body?{body:JSON.stringify(body)}:{}),
      });
      const data=await response.json().catch(()=>({}));
      if(response.status===401){setNeedsLogin(true);throw new Error("Sign in to use this feature.");}
      if(!response.ok)throw new Error(typeof data.detail==="string"?data.detail:"The action could not be completed.");
      setMessage(typeof data.message==="string"?data.message:"Saved.");
    }catch(error){setMessage(error instanceof Error?error.message:"Network error.");}
    finally{setBusy(false);}
  };

  const share=async()=>{
    const url=typeof window!=="undefined"?window.location.origin+"/opportunity/"+item.slug:"";
    try{
      if(navigator.share)await navigator.share({title:item.title,url});
      else{await navigator.clipboard.writeText(url);setMessage("Opportunity link copied.");}
    }catch(error){if(error instanceof Error&&error.name!=="AbortError")setMessage("Could not share this link.");}
  };
  const report=async()=>{
    const description=window.prompt("Describe the incorrect information or issue (at least 10 characters):");
    if(!description)return;
    const reportType=window.prompt("Issue type: incorrect_information, expired_deadline, broken_application_link, eligibility_error, duplicate, fraud_or_scam, other","incorrect_information");
    if(!reportType)return;
    const allowed=["incorrect_information","expired_deadline","broken_application_link","eligibility_error","duplicate","fraud_or_scam","other"];
    if(!allowed.includes(reportType)){setMessage("Choose one of the listed report types.");return;}
    await send("/api/v1/opportunities/"+item.id+"/report",{report_type:reportType,description});
  };

  return <div className="rahgo-opportunity-actions">
    <button onClick={()=>void send("/api/v1/users/me/saved/"+item.id)} disabled={busy}><Bookmark size={13}/> Save</button>
    <button onClick={()=>void send("/api/v1/applications",{opportunity_id:item.id,status:"interested"})} disabled={busy}><CalendarDays size={13}/> Track application</button>
    <button onClick={share}><ExternalLink size={13}/> Share</button>
    <button onClick={report}><CircleAlert size={13}/> Report</button>
    {message&&<span className="rahgo-opportunity-action-message">{message}{needsLogin&&<> <Link href="/login">Log in</Link></>}</span>}
  </div>;
}

export function OpportunityFeed({ endpoint, label = "opportunities" }: { endpoint: string; label?: string }) {
  const [data, setData] = useState<PageResponse<Opportunity> | null>(null);
  const [state, setState] = useState<"checking" | "missing-config" | "loading" | "ready" | "error">("checking");
  const [error, setError] = useState("");
  const [selectedIds,setSelectedIds]=useState<string[]>([]);

  const url = useMemo(() => apiUrl(endpoint), [endpoint]);

  useEffect(() => {
    const controller = new AbortController();
    const load = async () => {
      const params = new URLSearchParams(endpoint.split("?")[1] || "");
      let apiError: unknown = null;
      if (url) {
        try {
          const response = await fetchWithNetworkDiagnostics(url, { headers: { Accept: "application/json" }, signal: controller.signal, cache: "no-store" });
          if (!response.ok) throw new Error(response.status === 503 ? "The RAHGO database is not connected." : "The opportunity service returned HTTP " + response.status + ".");
          const result = await response.json() as PageResponse<Opportunity>;
          if (result.items?.length || [...params.keys()].some((key) => !["kind", "country", "exclude_country"].includes(key))) {
            setData(result); setState("ready"); setError(""); return;
          }
          // The legacy FastAPI opportunity table can be empty while the
          // approved catalogue has live records. Fall back only for filters
          // the catalogue view can enforce exactly.
          apiError = new Error("The legacy opportunity table returned no records; checking the approved catalog.");

        } catch (reason) {
          if (reason instanceof Error && reason.name === "AbortError") return;
          apiError = reason;
        }
      }
      try {
        const result = await fetchSupabaseCatalog(params, controller.signal);
        setData(result); setState("ready"); setError("");
      } catch (fallbackError) {
        if (fallbackError instanceof Error && fallbackError.name === "AbortError") return;
        const message = fallbackError instanceof Error ? fallbackError.message : "Could not load the live catalog.";
        setError(apiError instanceof Error ? message + " API: " + apiError.message : message);
        setState("error");
      }
    };
    setState("loading");
    void load();
    return () => controller.abort();
  }, [url, endpoint]);

  if (state === "checking" || state === "loading") return <div className="rahgo-feed-message"><RefreshCw size={17} className="rahgo-feed-spin"/> Connecting to the RAHGO opportunity database…</div>;
  if (state === "missing-config") return <div className="rahgo-feed-message"><CircleAlert size={18}/><div><strong>Live data service is not connected.</strong><p>Real {label} will appear here after the FastAPI service and PostgreSQL database are deployed and configured. No sample listings are displayed.</p></div></div>;
  if (state === "error") return <div className="rahgo-feed-message error"><CircleAlert size={18}/><div><strong>Could not load {label}.</strong><p>{error}</p></div></div>;
  if (!data?.items.length) return <div className="rahgo-feed-message"><Search size={18}/><div><strong>No published {label} yet.</strong><p>Records will appear only after official source checks and administrator approval. No invented listings are used.</p></div></div>;

  return (
    <div className="rahgo-live-feed" aria-live="polite">
      <div className="rahgo-feed-toolbar"><div className="rahgo-feed-count">{data.total.toLocaleString()} matching record{data.total === 1 ? "" : "s"}</div>{selectedIds.length>0&&<div className="rahgo-compare-selection"><span>{selectedIds.length} selected</span>{selectedIds.length>=2&&<Link href={"/compare?"+selectedIds.slice(0,3).map(id=>"ids="+encodeURIComponent(id)).join("&")}>Compare selected <ArrowUpRight size={13}/></Link>}</div>}</div>
      {data.items.map(item => (
        <article className="rahgo-live-card" key={item.id}>
          <div className="rahgo-live-card-icon"><GraduationCap size={20}/></div>
          <div className="rahgo-live-card-body">
            <div className="rahgo-live-card-meta"><span>{item.subcategory || item.kind}</span>{item.verification_status === "verified" && <span className="rahgo-live-verified">Evidence checked</span>}{item.status === "pending_review" && <span className="rahgo-review-status">Discovery · pending review</span>}</div>
            <h3><Link href={"/opportunity/" + item.slug}>{item.title}</Link></h3>
            {item.provider_name && <div className="rahgo-live-provider">Provider: {item.provider_name}</div>}
            <div className="rahgo-live-facts">
              {(item.location_text || item.city || item.country_code) && <span><MapPin size={13}/>{[item.location_text || item.city,item.country_code].filter(Boolean).join(", ")}</span>}
              {item.degree_level && <span><Building2 size={13}/>{item.degree_level}</span>}
              {item.funding_type && <span>{item.funding_type}</span>}
              {item.compensation_status === "paid" && <span>Paid / stipend</span>}
              {item.compensation_status === "unpaid" && <span>Unpaid (source-confirmed)</span>}
              {item.application_fee_status === "free" && <span>Free application (source-confirmed)</span>}
              {item.application_fee_status === "paid" && item.application_fee_amount !== null && item.application_fee_amount !== undefined && <span>Application fee: {item.application_fee_amount} {item.application_fee_currency || ""}</span>}
              {(item.salary_amount !== null && item.salary_amount !== undefined) && <span>Salary: {item.salary_amount} {item.salary_currency || ""}</span>}
              {(item.stipend_amount !== null && item.stipend_amount !== undefined) && <span>Stipend: {item.stipend_amount} {item.stipend_currency || ""}</span>}
              {item.visa_sponsorship === true && <span>Visa sponsorship confirmed</span>}
              {item.deadline && <span><CalendarDays size={13}/>Deadline: {prettyDate(item.deadline,item.deadline_timezone)}</span>}
            </div>
            {item.description && <p>{item.description.slice(0,230)}{item.description.length > 230 ? "…" : ""}</p>}
            <label className="rahgo-compare-check"><input type="checkbox" checked={selectedIds.includes(item.id)} onChange={e=>setSelectedIds(current=>e.target.checked?(current.length<3?[...current,item.id]:current):current.filter(id=>id!==item.id))} disabled={!selectedIds.includes(item.id)&&selectedIds.length>=3}/> Compare</label>
            <OpportunityActions item={item}/>
            <div className="rahgo-live-card-links">
              <Link href={"/opportunity/" + item.slug}>View details <ArrowUpRight size={14}/></Link>
            </div>
          </div>
        </article>
      ))}
    </div>
  );
}

type University = { id:string; name:string; slug:string; country_code:string; city?:string|null; university_type?:string|null; official_url?:string|null; admissions_url?:string|null; verified_status:string };
type Programme = { id:string; university_id:string; name:string; degree_level:string; field_of_study?:string|null; tuition_currency?:string|null; annual_tuition?:string|null; application_fee?:string|null; application_fee_currency?:string|null; application_fee_waived?:boolean|null; ielts_requirement?:string|null; toefl_requirement?:string|null; moi_accepted?:boolean|null; deadline?:string|null; official_application_url?:string|null; status:string };

export function UniversityDirectoryFeed({ endpoint="/api/v1/universities" }: { endpoint?: string }) {
  const [items,setItems]=useState<University[]|null>(null);
  const [state,setState]=useState<"loading"|"missing"|"ready"|"error">("loading");
  useEffect(()=>{
    const url=apiUrl(endpoint);
    if(!url){setState("missing");return;}
    const controller=new AbortController();
    fetchWithNetworkDiagnostics(url,{signal:controller.signal,cache:"no-store"})
      .then(async r=>{if(!r.ok)throw new Error("University directory service is unavailable.");return r.json();})
      .then(v=>{setItems(v.items||[]);setState("ready");})
      .catch(e=>{if(e.name!=="AbortError")setState("error");});
    return ()=>controller.abort();
  },[endpoint]);
  if(state==="loading")return <div className="rahgo-feed-message"><RefreshCw size={17} className="rahgo-feed-spin"/> Loading university directory…</div>;
  if(state==="missing")return <div className="rahgo-feed-message"><CircleAlert size={18}/><div><strong>University database is not connected.</strong><p>University profiles will be shown after PostgreSQL is deployed and verified university records are added. No fictional universities are displayed.</p></div></div>;
  if(state==="error")return <div className="rahgo-feed-message error"><CircleAlert size={18}/> University records could not be loaded.</div>;
  if(!items?.length)return <div className="rahgo-feed-message"><Building2 size={18}/><div><strong>No university profiles have been published yet.</strong><p>University records must have official source evidence and administrator review before appearing here.</p></div></div>;
  return <div className="rahgo-live-feed">{items.map(u=><article className="rahgo-live-card" key={u.id}><div className="rahgo-live-card-icon"><Building2 size={20}/></div><div className="rahgo-live-card-body"><h3>{u.name}</h3><div className="rahgo-live-facts"><span><MapPin size={13}/>{[u.city,u.country_code].filter(Boolean).join(", ")}</span>{u.university_type&&<span>{u.university_type}</span>}</div><div className="rahgo-live-card-links">{u.official_url&&<a href={u.official_url} target="_blank" rel="noopener noreferrer">Official website <ExternalLink size={13}/></a>}{u.admissions_url&&<a href={u.admissions_url} target="_blank" rel="noopener noreferrer">Admissions <ExternalLink size={13}/></a>}</div></div></article>)}</div>;
}

export function ProgrammeFeed({ endpoint="/api/v1/programmes" }: { endpoint?: string }) {
  const [items,setItems]=useState<Programme[]|null>(null);
  const [authState,setAuthState]=useState<"checking"|"guest"|"authenticated"|"error">("checking");
  const [state,setState]=useState<"loading"|"missing"|"ready"|"error">("loading");

  useEffect(()=>{
    const url=apiUrl("/api/v1/auth/me");
    if(!url){setAuthState("error");return;}
    const controller=new AbortController();
    fetchWithNetworkDiagnostics(url,{credentials:"include",headers:{Accept:"application/json"},signal:controller.signal,cache:"no-store"})
      .then(response=>{
        if(response.status===401||response.status===403){setAuthState("guest");return;}
        if(!response.ok){setAuthState("error");return;}
        setAuthState("authenticated");
      })
      .catch((error: unknown)=>{
        if(error instanceof Error&&error.name==="AbortError")return;
        setAuthState("error");
      });
    return ()=>controller.abort();
  },[]);

  useEffect(()=>{
    if(authState!=="authenticated")return;
    const url=apiUrl(endpoint);
    if(!url){setState("missing");return;}
    const controller=new AbortController();
    fetchWithNetworkDiagnostics(url,{credentials:"include",signal:controller.signal,cache:"no-store"})
      .then(async response=>{
        if(!response.ok) throw new Error("Programme service unavailable.");
        return response.json();
      })
      .then((result: {items: Programme[]})=>{
        setItems(result.items || []);
        setState("ready");
      })
      .catch((error: unknown)=>{
        if(error instanceof Error && error.name==="AbortError") return;
        setState("error");
      });
    return ()=>controller.abort();
  },[endpoint,authState]);

  if(authState==="checking") return <div className="rahgo-feed-message"><RefreshCw size={17} className="rahgo-feed-spin"/> Checking your RAHGO account…</div>;
  if(authState==="guest") return (
    <section className="rahgo-detail-account-gate">
      <span className="rahgo-detail-account-icon"><ShieldCheck size={24}/></span>
      <div>
        <p className="rahgo-detail-account-kicker">MEMBER ACCESS</p>
        <h2>Create a free account to view admission details</h2>
        <p>Preview university and programme names on RAHGO. A verified free account is required to view tuition, application fees, entry requirements, deadlines and official application links.</p>
        <div className="rahgo-detail-account-actions">
          <Link href={"/register?next="+encodeURIComponent("/university-admissions")}>Create free account <ArrowUpRight size={15}/></Link>
          <Link href={"/login?next="+encodeURIComponent("/university-admissions")}>Already have an account? Log in</Link>
        </div>
      </div>
    </section>
  );
  if(authState==="error") return <div className="rahgo-feed-message error"><CircleAlert size={18}/><div><strong>We could not verify your account.</strong><p>Please check your connection and try again. Admission details remain protected until your session is verified.</p><Link href="/login">Sign in</Link></div></div>;
  if(state==="loading") return <div className="rahgo-feed-message"><RefreshCw size={17} className="rahgo-feed-spin"/> Loading study programmes…</div>;
  if(state==="missing") return <div className="rahgo-feed-message"><CircleAlert size={18}/><div><strong>Admissions database is not connected.</strong><p>Programme records will appear when official university admission data is stored and reviewed. No fabricated tuition fees, application fees or entry requirements are displayed.</p></div></div>;
  if(state==="error") return <div className="rahgo-feed-message error"><CircleAlert size={18}/> Admission programmes could not be loaded.</div>;
  if(!items?.length) return <div className="rahgo-feed-message"><GraduationCap size={18}/><div><strong>No published admission programmes yet.</strong><p>Programme fees, deadlines and entry requirements will appear only when supported by official university evidence.</p></div></div>;

  return (
    <div className="rahgo-live-feed">
      {items.map((programme)=>{
        const fee = programme.application_fee === null || programme.application_fee === undefined
          ? (programme.application_fee_waived ? "Waived" : null)
          : Number(programme.application_fee) === 0
            ? "Free"
            : String(programme.application_fee) + " " + (programme.application_fee_currency || "");
        const tuition = programme.annual_tuition === null || programme.annual_tuition === undefined
          ? null
          : String(programme.annual_tuition) + " " + (programme.tuition_currency || "");
        return (
          <article className="rahgo-live-card" key={programme.id}>
            <div className="rahgo-live-card-icon"><GraduationCap size={20}/></div>
            <div className="rahgo-live-card-body">
              <div className="rahgo-live-card-meta"><span>{programme.degree_level}</span></div>
              <h3>{programme.name}</h3>
              <div className="rahgo-live-facts">
                {programme.field_of_study && <span>{programme.field_of_study}</span>}
                {tuition !== null && <span>Annual tuition: {tuition}</span>}
                {fee !== null && <span>Application fee: {fee}</span>}
                {programme.ielts_requirement && <span>IELTS: {programme.ielts_requirement}</span>}
                {programme.toefl_requirement && <span>TOEFL: {programme.toefl_requirement}</span>}
                {programme.moi_accepted === true && <span>MOI accepted</span>}
                {programme.deadline && <span><CalendarDays size={13}/>Deadline: {prettyDate(programme.deadline)}</span>}
              </div>
              <div className="rahgo-live-card-links">
                {programme.official_application_url && <a href={programme.official_application_url} target="_blank" rel="noopener noreferrer">Official application <ExternalLink size={13}/></a>}
              </div>
            </div>
          </article>
        );
      })}
    </div>
  );
}

export function UniversityDetailFeed({ slug }: { slug: string }) {
  const [university,setUniversity]=useState<University|null>(null);
  const [programmes,setProgrammes]=useState<Programme[]>([]);
  const [authState,setAuthState]=useState<"checking"|"guest"|"authenticated"|"error">("checking");
  const [state,setState]=useState<"loading"|"missing"|"ready"|"error">("loading");

  useEffect(()=>{
    const base=(process.env.NEXT_PUBLIC_RAHGO_API_URL||"").replace(/\/$/,"");
    if(!base){setAuthState("error");return;}
    const controller=new AbortController();
    fetchWithNetworkDiagnostics(base+"/api/v1/auth/me",{credentials:"include",headers:{Accept:"application/json"},signal:controller.signal,cache:"no-store"})
      .then(response=>{
        if(response.status===401||response.status===403){setAuthState("guest");return;}
        if(!response.ok){setAuthState("error");return;}
        setAuthState("authenticated");
      })
      .catch(error=>{if(error instanceof Error&&error.name!=="AbortError")setAuthState("error");});
    return ()=>controller.abort();
  },[]);

  useEffect(()=>{
    if(authState!=="authenticated")return;
    const base=(process.env.NEXT_PUBLIC_RAHGO_API_URL||"").replace(/\/$/,"");
    if(!base){setState("missing");return;}
    const controller=new AbortController();
    fetchWithNetworkDiagnostics(base+"/api/v1/universities/"+encodeURIComponent(slug),{credentials:"include",signal:controller.signal,cache:"no-store"})
      .then(async r=>{if(!r.ok)throw new Error("University record was not found.");return r.json();})
      .then(async value=>{
        setUniversity(value);
        const programmeResponse=await fetchWithNetworkDiagnostics(base+"/api/v1/programmes?university_id="+encodeURIComponent(value.id),{credentials:"include",signal:controller.signal,cache:"no-store"});
        if(programmeResponse.ok){const result=await programmeResponse.json();setProgrammes(result.items||[]);}
        else throw new Error("Admission programme details are unavailable.");
        setState("ready");
      })
      .catch(error=>{if(error instanceof Error&&error.name!=="AbortError")setState("error");});
    return ()=>controller.abort();
  },[slug,authState]);

  if(authState==="checking")return <div className="rahgo-feed-message"><RefreshCw size={17} className="rahgo-feed-spin"/> Checking your RAHGO account…</div>;
  if(authState==="guest")return (
    <section className="rahgo-detail-account-gate">
      <span className="rahgo-detail-account-icon"><ShieldCheck size={24}/></span>
      <div>
        <p className="rahgo-detail-account-kicker">MEMBER ACCESS</p>
        <h2>Create a free account to view university and admission details</h2>
        <p>University profiles, programme fees, entry requirements, deadlines and admission links are available after you create and verify a free RAHGO account.</p>
        <div className="rahgo-detail-account-actions">
          <Link href={"/register?next="+encodeURIComponent("/universities/"+slug)}>Create free account <ArrowUpRight size={15}/></Link>
          <Link href={"/login?next="+encodeURIComponent("/universities/"+slug)}>Already have an account? Log in</Link>
        </div>
      </div>
    </section>
  );
  if(authState==="error")return <div className="rahgo-feed-message error"><CircleAlert size={18}/><div><strong>We could not verify your account.</strong><p>Please check your connection and try again. University and admission details remain protected until your session is verified.</p><Link href="/login">Sign in</Link></div></div>;
  if(state==="loading")return <div className="rahgo-feed-message"><RefreshCw size={17} className="rahgo-feed-spin"/> Loading university profile…</div>;
  if(state==="missing")return <div className="rahgo-feed-message"><CircleAlert size={18}/><div><strong>University database is not connected.</strong><p>Profiles, programmes and admission links will appear after official university records have been added and reviewed.</p></div></div>;
  if(state==="error"||!university)return <div className="rahgo-feed-message error"><CircleAlert size={18}/><div><strong>University profile unavailable.</strong><p>No verified university record was found for this address.</p></div></div>;
  return <div className="rahgo-university-detail">
    <div className="rahgo-university-profile"><span className="rahgo-university-mark"><Building2 size={26}/></span><div><h2>{university.name}</h2><p>{[university.city,university.country_code,university.university_type].filter(Boolean).join(" · ")}</p><div className="rahgo-live-card-links">{university.official_url&&<a href={university.official_url} target="_blank" rel="noopener noreferrer">Official website <ExternalLink size={13}/></a>}{university.admissions_url&&<a href={university.admissions_url} target="_blank" rel="noopener noreferrer">Admissions portal <ExternalLink size={13}/></a>}</div></div></div>
    <h3>Published study programmes</h3>
    {!programmes.length?<p className="rahgo-feed-no-programmes">No published programme records are linked to this university yet.</p>:programmes.map(programme=><article className="rahgo-live-card" key={programme.id}><div className="rahgo-live-card-icon"><GraduationCap size={20}/></div><div className="rahgo-live-card-body"><div className="rahgo-live-card-meta"><span>{programme.degree_level}</span></div><h3>{programme.name}</h3><div className="rahgo-live-facts">{programme.field_of_study&&<span>{programme.field_of_study}</span>}{programme.annual_tuition&&<span>Annual tuition: {programme.annual_tuition} {programme.tuition_currency||""}</span>}{programme.application_fee&&<span>Application fee: {programme.application_fee} {programme.application_fee_currency||""}</span>}{programme.deadline&&<span><CalendarDays size={13}/>Deadline: {prettyDate(programme.deadline)}</span>}</div>{programme.official_application_url&&<div className="rahgo-live-card-links"><a href={programme.official_application_url} target="_blank" rel="noopener noreferrer">Official application <ExternalLink size={13}/></a></div>}</div></article>)}
  </div>;
}



export function OpportunityDetailFeed({ slug }: { slug: string }) {
  const [item,setItem]=useState<Opportunity|null>(null);
  const [authState,setAuthState]=useState<"checking"|"guest"|"authenticated"|"error">("checking");
  const [state,setState]=useState<"loading"|"missing"|"ready"|"not-found"|"error">("loading");
  const base=(process.env.NEXT_PUBLIC_RAHGO_API_URL||"").replace(/\/$/,"");

  // Full opportunity details are account-only. Check the HttpOnly browser
  // session with the API before requesting the private detail response.
  useEffect(()=>{
    const controller=new AbortController();
    if(!base){setAuthState("guest");return ()=>controller.abort();}

    fetchWithNetworkDiagnostics(base+"/api/v1/auth/me",{
      credentials:"include",
      headers:{Accept:"application/json"},
      signal:controller.signal,
      cache:"no-store"
    }).then(response=>{
      if(response.status===401||response.status===403){setAuthState("guest");return;}
      if(!response.ok){setAuthState("error");return;}
      setAuthState("authenticated");
    }).catch(error=>{
      if(error instanceof Error&&error.name==="AbortError")return;
      setAuthState("error");
    });
    return ()=>controller.abort();
  },[base]);

  useEffect(()=>{
    if(authState!=="authenticated")return;
    const controller=new AbortController();
    const load=async()=>{
      setState("loading");
      try{
        const response=await fetchWithNetworkDiagnostics(base+"/api/v1/opportunities/"+encodeURIComponent(slug),{
          credentials:"include",signal:controller.signal,cache:"no-store"
        });
        if(response.ok){const value=await response.json();setItem(value);setState("ready");return;}
        if(response.status!==404)throw new Error("The opportunity service returned HTTP "+response.status+".");
      }catch(error){
        if(error instanceof Error&&error.name==="AbortError")return;
        if(!(error instanceof Error)||!error.message.includes("HTTP 404")){setState("error");return;}
      }
      setState("not-found");
    };
    void load();
    return ()=>controller.abort();
  },[slug,base,authState]);

  if(authState==="checking")return <div className="rahgo-feed-message"><RefreshCw size={17} className="rahgo-feed-spin"/> Checking your RAHGO account…</div>;
  if(authState==="guest")return (
    <section className="rahgo-detail-account-gate">
      <span className="rahgo-detail-account-icon"><ShieldCheck size={24}/></span>
      <div>
        <p className="rahgo-detail-account-kicker">MEMBER ACCESS</p>
        <h2>Create a free account to view full details</h2>
        <p>Browse opportunity previews without signing in. A free RAHGO account is required to open complete eligibility criteria, required documents, verification information and application details.</p>
        <div className="rahgo-detail-account-actions">
          <Link href={"/register?next="+encodeURIComponent("/opportunity/"+slug)}>Create free account <ArrowUpRight size={15}/></Link>
          <Link href={"/login?next="+encodeURIComponent("/opportunity/"+slug)}>Already have an account? Log in</Link>
        </div>
      </div>
    </section>
  );
  if(authState==="error")return <div className="rahgo-feed-message error"><CircleAlert size={18}/><div><strong>We could not verify your account.</strong><p>Please check your connection and try again. Opportunity details remain protected until your session is verified.</p><Link href="/login">Sign in</Link></div></div>;
  if(state==="loading")return <div className="rahgo-feed-message"><RefreshCw size={17} className="rahgo-feed-spin"/> Loading published opportunity…</div>;
  if(state==="missing")return <div className="rahgo-feed-message"><CircleAlert size={18}/><div><strong>Opportunity database is not connected.</strong><p>Detail records will appear after the FastAPI service and PostgreSQL database are deployed.</p></div></div>;
  if(state==="not-found")return <div className="rahgo-feed-message"><CircleAlert size={18}/><div><strong>This opportunity is not publicly available.</strong><p>It may be pending review, unpublished, expired or not found. RAHGO does not reveal private review records.</p></div></div>;
  if(state==="error"||!item)return <div className="rahgo-feed-message error"><CircleAlert size={18}/><div><strong>Opportunity could not be loaded.</strong><p>Please try again later.</p></div></div>;

  const fact=(label:string,value:string|null|undefined)=>value?<div className="rahgo-detail-fact" key={label}><small>{label}</small><strong>{value}</strong></div>:null;
  const amount=(value:number|string|null|undefined,currency?:string|null)=>value===null||value===undefined?null:String(value)+(currency?" "+currency:"");
  return (
    <article className="rahgo-opportunity-detail">
      <div className="rahgo-detail-heading">
        <div><span className="rahgo-live-card-meta"><span>{item.subcategory||item.kind}</span>{item.verification_status==="verified"&&<span className="rahgo-live-verified">Evidence checked</span>}</span><h2>{item.title}</h2><p>{[item.provider_name,item.location_text || item.city,item.country_code,item.degree_level].filter(Boolean).join(" · ")}</p></div>
        <span className={"rahgo-detail-status "+(item.status==="open"?"open":"neutral")}>{item.status === "pending_review" ? "Pending review · not verified" : item.status}</span>
      </div>
      {item.description&&<section><h3>About this opportunity</h3><p>{item.description}</p></section>}
      {item.eligibility_summary&&<section><h3>Eligibility summary</h3><p>{item.eligibility_summary}</p></section>}
      <section><h3>Key details</h3><div className="rahgo-detail-grid">
        {fact("Category",item.subcategory||item.kind)}
        {fact("Country",item.country_code)}
        {fact("Location",item.location_text || item.city)}
        {fact("Degree level",item.degree_level)}
        {fact("Funding",item.funding_type)}
        {fact("Tuition coverage",item.tuition_coverage)}
        {fact("Tuition fee",amount(item.tuition_fee_amount,item.tuition_fee_currency))}
        {fact("Application fee",item.application_fee_status==="free"?"Free (confirmed)":item.application_fee_status==="paid"?amount(item.application_fee_amount,item.application_fee_currency):"Unknown")}
        {fact("Compensation",item.compensation_status==="paid"?"Paid":item.compensation_status==="unpaid"?"Unpaid (confirmed)":"Unknown")}
        {fact("Salary",amount(item.salary_amount,item.salary_currency))}
        {fact("Stipend",amount(item.stipend_amount,item.stipend_currency))}
        {fact("Payment frequency",item.amount_frequency)}
        {fact("Duration",item.duration_text)}
        {fact("Work arrangement",item.work_arrangement)}
        {fact("Employment type",item.employment_type)}
        {fact("Visa sponsorship",item.visa_sponsorship===true?"Confirmed":item.visa_sponsorship===false?"Not offered":"Unknown")}
        {fact("Opening date",item.opening_date?prettyDate(item.opening_date):null)}
        {fact("Deadline",item.deadline?prettyDate(item.deadline,item.deadline_timezone):null)}
      </div></section>
      {(item.eligible_nationalities?.length||item.degree_level||item.minimum_gpa||item.minimum_percentage||item.maximum_age||item.ielts_requirement||item.toefl_requirement||item.alternative_english_proof||item.entrance_exam)&&<section><h3>Eligibility and requirements</h3><div className="rahgo-detail-grid">
        {fact("Eligible nationalities",item.eligible_nationalities?.join(", "))}
        {fact("Minimum GPA",item.minimum_gpa)}
        {fact("Minimum percentage",item.minimum_percentage===null||item.minimum_percentage===undefined?null:String(item.minimum_percentage)+"%")}
        {fact("Maximum age",item.maximum_age===null||item.maximum_age===undefined?null:String(item.maximum_age))}
        {fact("IELTS",item.ielts_requirement)}
        {fact("TOEFL",item.toefl_requirement)}
        {fact("Alternative English proof",item.alternative_english_proof)}
        {fact("Entrance exam",item.entrance_exam)}
      </div>{item.eligibility_rules&&<pre className="rahgo-detail-json">{JSON.stringify(item.eligibility_rules,null,2)}</pre>}</section>}
      {item.benefits?.length ? <section><h3>Benefits</h3><ul>{item.benefits.map((benefit,index)=><li key={index}>{benefit}</li>)}</ul></section>:null}
      {item.required_documents?.length ? <section><h3>Required documents</h3><ul>{item.required_documents.map((doc,index)=><li key={index}>{doc}</li>)}</ul></section>:null}
      <section><h3>Source and verification</h3><div className="rahgo-detail-grid">
        {fact("Verification status",item.verification_status)}
        {fact("Last checked",item.last_checked_at?prettyDate(item.last_checked_at):null)}
        {fact("Last verified",item.last_verified_at?prettyDate(item.last_verified_at):null)}
      </div><OpportunityActions item={item}/>
      <div className="rahgo-live-card-links"><a href={item.original_source_url} target="_blank" rel="noopener noreferrer">Original source <ExternalLink size={13}/></a><a href={item.official_url} target="_blank" rel="noopener noreferrer">Official provider page <ExternalLink size={13}/></a></div></section>
      {item.application_url&&<section className="rahgo-detail-apply"><div><strong>Continue with the official provider</strong><p>RAHGO does not submit applications on your behalf.</p></div><a href={item.application_url} target="_blank" rel="noopener noreferrer">Open application <ExternalLink size={14}/></a></section>}
    </article>
  );
}



type CountryRecord = {
  country_code:string;name:string;region?:string|null;
  official_education_url?:string|null;official_jobs_url?:string|null;
  study_visa_url?:string|null;financial_proof_url?:string|null;
  living_cost_min?:number|string|null;living_cost_max?:number|string|null;
  living_cost_currency?:string|null;living_cost_period?:string|null;
  living_cost_source_url?:string|null;country_info_checked_at?:string|null;
};

export function CountryInfoFeed({ countryCode }: { countryCode:string }) {
  const [country,setCountry]=useState<CountryRecord|null>(null);
  const [state,setState]=useState<"loading"|"missing"|"ready"|"not-found"|"error">("loading");
  useEffect(()=>{
    const base=(process.env.NEXT_PUBLIC_RAHGO_API_URL||"").replace(/\/$/,"");
    if(!base){setState("missing");return;}
    const controller=new AbortController();
    fetchWithNetworkDiagnostics(base+"/api/v1/countries?code="+encodeURIComponent(countryCode),{signal:controller.signal,cache:"no-store"})
      .then(async response=>{
        if(!response.ok)throw new Error("Country directory unavailable.");
        return response.json();
      })
      .then((result:{items:CountryRecord[]})=>{
        const matched=(result.items||[]).find(item=>item.country_code.toUpperCase()===countryCode.toUpperCase());
        setCountry(matched||null);
        setState(matched?"ready":"not-found");
      })
      .catch((error:unknown)=>{
        if(error instanceof Error&&error.name==="AbortError")return;
        setState("error");
      });
    return ()=>controller.abort();
  },[countryCode]);
  if(state==="loading")return <div className="rahgo-feed-message"><RefreshCw size={17} className="rahgo-feed-spin"/> Loading country information…</div>;
  if(state==="missing")return <div className="rahgo-feed-message"><CircleAlert size={18}/><div><strong>Country information service is not connected.</strong><p>Official study, visa and living-cost information will appear after the country directory database is deployed.</p></div></div>;
  if(state==="error")return <div className="rahgo-feed-message error"><CircleAlert size={18}/> Country information could not be loaded.</div>;
  if(state==="not-found"||!country)return <div className="rahgo-feed-message"><CircleAlert size={18}/><div><strong>No country profile has been added yet.</strong><p>The country reference can be browsed, but no official country profile is published.</p></div></div>;
  const hasCost=country.living_cost_min!==null&&country.living_cost_min!==undefined||country.living_cost_max!==null&&country.living_cost_max!==undefined;
  return (
    <section className="rahgo-country-profile">
      <div className="rahgo-country-profile-heading"><span className="rahgo-country-code">{country.country_code}</span><div><h3>{country.name}</h3><p>{country.region||"Study destination"}</p></div></div>
      <div className="rahgo-country-facts">
        {hasCost&&<div><small>Living-cost range</small><strong>{country.living_cost_min??"—"} – {country.living_cost_max??"—"} {country.living_cost_currency||""}</strong><span>{country.living_cost_period||"Period not specified"}</span></div>}
        {country.country_info_checked_at&&<div><small>Country information last checked</small><strong>{prettyDate(country.country_info_checked_at)}</strong></div>}
      </div>
      <div className="rahgo-live-card-links">
        {country.official_education_url&&<a href={country.official_education_url} target="_blank" rel="noopener noreferrer">Official education portal <ExternalLink size={13}/></a>}
        {country.official_jobs_url&&<a href={country.official_jobs_url} target="_blank" rel="noopener noreferrer">Official jobs portal <ExternalLink size={13}/></a>}
        {country.study_visa_url&&<a href={country.study_visa_url} target="_blank" rel="noopener noreferrer">Study visa information <ExternalLink size={13}/></a>}
        {country.financial_proof_url&&<a href={country.financial_proof_url} target="_blank" rel="noopener noreferrer">Financial proof requirements <ExternalLink size={13}/></a>}
        {country.living_cost_source_url&&<a href={country.living_cost_source_url} target="_blank" rel="noopener noreferrer">Living-cost source <ExternalLink size={13}/></a>}
      </div>
      {!hasCost&&!country.study_visa_url&&!country.financial_proof_url&&<p className="rahgo-country-data-note">Living costs and visa requirements are not published in RAHGO for this country yet. Check the linked official government portal when available.</p>}
    </section>
  );
}

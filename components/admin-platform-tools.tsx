"use client";

import { fetchWithNetworkDiagnostics } from "@/lib/rahgo-network";

import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, CircleAlert, LoaderCircle, Plus, RefreshCw, Save, Send, ShieldCheck } from "lucide-react";

type ToolTab="CMS"|"Languages"|"Advertisements"|"Support"|"Plans"|"Payments"|"Newsletter";
type RecordRow=Record<string,any>;
const tabs:ToolTab[]=["CMS","Languages","Advertisements","Support","Plans","Payments","Newsletter"];

export function AdminPlatformTools() {
  const base=(process.env.NEXT_PUBLIC_RAHGO_API_URL||"").replace(/\/$/,"");
  const [tab,setTab]=useState<ToolTab>("CMS");
  const [rows,setRows]=useState<RecordRow[]>([]);
  const [loading,setLoading]=useState(false);
  const [saving,setSaving]=useState(false);
  const [error,setError]=useState("");
  const [notice,setNotice]=useState("");
  const [selectedId,setSelectedId]=useState("");

  const [slug,setSlug]=useState("");const [title,setTitle]=useState("");const [body,setBody]=useState("");
  const [langCode,setLangCode]=useState("ur");const [langName,setLangName]=useState("Urdu");const [direction,setDirection]=useState<"ltr"|"rtl">("rtl");const [enabled,setEnabled]=useState(false);
  const [translationKey,setTranslationKey]=useState("");const [translationText,setTranslationText]=useState("");
  const [adTitle,setAdTitle]=useState("");const [adUrl,setAdUrl]=useState("");const [adSponsor,setAdSponsor]=useState("");const [adPlacement,setAdPlacement]=useState("homepage");const [adStatus,setAdStatus]=useState("draft");
  const [ticketStatus,setTicketStatus]=useState("in_progress");const [ticketPriority,setTicketPriority]=useState("normal");const [staffReply,setStaffReply]=useState("");
  const [planCode,setPlanCode]=useState("free");const [planName,setPlanName]=useState("Free");const [planAudience,setPlanAudience]=useState<"user"|"organization">("user");const [planAmount,setPlanAmount]=useState("0");const [planCurrency,setPlanCurrency]=useState("USD");const [planInterval,setPlanInterval]=useState("none");const [planFeatures,setPlanFeatures]=useState("{}");
  const [newsletterSubject,setNewsletterSubject]=useState("");const [newsletterBody,setNewsletterBody]=useState("");

  const request=useCallback(async(path:string,options:RequestInit={})=>{
    if(!base)throw new Error("RAHGO API is not connected.");
    const response=await fetchWithNetworkDiagnostics(base+path,{...options,credentials:"include",headers:{"Accept":"application/json",...(options.body?{"Content-Type":"application/json"}:{}),...(options.headers||{})}});
    const data=await response.json().catch(()=>({}));
    if(!response.ok)throw new Error(data.detail||"Request failed with HTTP "+response.status+".");
    return data;
  },[base]);

  const load=useCallback(async()=>{
    setLoading(true);setError("");
    const routes:Record<ToolTab,string>={
      CMS:"/api/v1/admin/pages",
      Languages:"/api/v1/admin/languages",
      Advertisements:"/api/v1/admin/advertisements",
      Support:"/api/v1/admin/support/tickets",
      Plans:"/api/v1/admin/billing/plans",
      Payments:"/api/v1/admin/billing/payments",
      Newsletter:"/api/v1/admin/newsletter/subscribers"
    };
    try{const data=await request(routes[tab]);setRows(data.items||[]);}
    catch(reason){setRows([]);setError(reason instanceof Error?reason.message:"Could not load platform records.");}
    finally{setLoading(false);}
  },[request,tab]);
  useEffect(()=>{void load();},[load]);

  const submit=async(action:()=>Promise<unknown>,success:string)=>{
    setSaving(true);setError("");setNotice("");
    try{await action();setNotice(success);await load();}
    catch(reason){setError(reason instanceof Error?reason.message:"The operation could not be completed.");}
    finally{setSaving(false);}
  };

  const savePage=()=>submit(async()=>{
    const payload={slug,title,body_markdown:body,publication_status:"draft"};
    if(selectedId)await request("/api/v1/admin/pages/"+selectedId,{method:"PATCH",body:JSON.stringify(payload)});
    else await request("/api/v1/admin/pages",{method:"POST",body:JSON.stringify(payload)});
    setSelectedId("");
  },"Draft saved. Publish it after a final review.");
  const publishPage=(id:string)=>submit(()=>request("/api/v1/admin/pages/"+id+"/publish",{method:"POST"}),"Page published.");
  const choosePage=(row:RecordRow)=>{setSelectedId(row.id);setSlug(row.slug);setTitle(row.title);};

  const saveLanguage=()=>submit(()=>request("/api/v1/admin/languages/"+encodeURIComponent(langCode),{method:"PUT",body:JSON.stringify({code:langCode,name:langName,direction,is_enabled:enabled})}),"Language catalogue updated.");
  const saveTranslation=()=>submit(()=>request("/api/v1/admin/translations",{method:"PUT",body:JSON.stringify({language_code:langCode,translation_key:translationKey,translated_text:translationText,review_status:"draft"})}),"Translation saved as draft for review.");
  const approveTranslation=(id:string)=>submit(()=>request("/api/v1/admin/translations/"+id+"/approve",{method:"POST"}),"Translation approved.");
  const listTranslations=()=>submit(async()=>{const data=await request("/api/v1/admin/translations?language_code="+encodeURIComponent(langCode));setRows(data.items||[]);},"Translations loaded.");

  const saveAd=()=>submit(()=>request("/api/v1/admin/advertisements",{method:"POST",body:JSON.stringify({title:adTitle,target_url:adUrl,placement:adPlacement,sponsor_name:adSponsor,status:adStatus})}),"Advertisement saved as draft.");
  const updateAdStatus=(row:RecordRow,status:string)=>submit(()=>request("/api/v1/admin/advertisements/"+row.id,{method:"PATCH",body:JSON.stringify({title:row.title,target_url:row.target_url,placement:row.placement,sponsor_name:row.sponsor_name,status,starts_at:row.starts_at,ends_at:row.ends_at})}),"Advertisement status updated.");

  const updateTicket=(row:RecordRow)=>submit(()=>request("/api/v1/admin/support/tickets/"+row.id,{method:"PATCH",body:JSON.stringify({status:ticketStatus,priority:ticketPriority,staff_reply:staffReply||null})}),"Support ticket updated.");

  const savePlan=()=>submit(async()=>{
    const features=JSON.parse(planFeatures);
    await request("/api/v1/admin/billing/plans/"+encodeURIComponent(planCode),{method:"PUT",body:JSON.stringify({code:planCode,name:planName,audience:planAudience,amount:planAmount,currency:planCurrency,billing_interval:planInterval,features,is_active:true})});
  },"Plan catalogue updated. Checkout remains disabled until payment integration is configured.");

  const sendNewsletter=()=>submit(()=>request("/api/v1/admin/newsletter/campaigns",{method:"POST",body:JSON.stringify({subject:newsletterSubject,body_text:newsletterBody})}),"Newsletter campaign queued for confirmed, opted-in subscribers.");

  if(!base)return <div className="rahgo-platform-tools-state"><CircleAlert size={18}/><div><strong>Platform API is not connected.</strong><p>CMS, language, advertisement, support and billing tools will load after the FastAPI backend is deployed and its URL is configured.</p></div></div>;

  return <section className="rahgo-platform-tools">
    <div className="rahgo-platform-tool-tabs">{tabs.map(item=><button className={item===tab?"active":""} key={item} onClick={()=>setTab(item)}>{item}</button>)}</div>
    <div className="rahgo-platform-tools-heading"><div><span>ADMIN PLATFORM MANAGEMENT</span><h2>{tab}</h2><p>Changes are saved through permission-checked backend APIs and recorded in the audit log.</p></div><button onClick={()=>void load()} disabled={loading}><RefreshCw size={14}/> Refresh</button></div>
    {error&&<div className="rahgo-platform-tools-alert error"><CircleAlert size={15}/>{error}</div>}
    {notice&&<div className="rahgo-platform-tools-alert success"><CheckCircle2 size={15}/>{notice}</div>}
    {loading?<div className="rahgo-platform-tools-state"><LoaderCircle className="rahgo-feed-spin" size={17}/> Loading {tab.toLowerCase()}…</div>:null}

    {tab==="CMS"&&<div className="rahgo-platform-two-col">
      <div className="rahgo-platform-card"><h3>{selectedId?"Edit page draft":"Create website page"}</h3><label>URL slug<input value={slug} onChange={e=>setSlug(e.target.value)} placeholder="about-rahgo"/></label><label>Page title<input value={title} onChange={e=>setTitle(e.target.value)} placeholder="About RAHGO"/></label><label>Markdown content<textarea rows={12} value={body} onChange={e=>setBody(e.target.value)} placeholder="# Page heading&#10;Write page content here…"/></label><div className="rahgo-platform-actions"><button onClick={()=>void savePage()} disabled={saving||!slug||!title||!body}><Save size={14}/> Save draft</button><button className="secondary" onClick={()=>{setSelectedId("");setSlug("");setTitle("");setBody("");}}>New page</button></div></div>
      <div className="rahgo-platform-card"><h3>Existing pages</h3>{rows.map(row=><article className="rahgo-platform-row" key={row.id}><div><strong>{row.title}</strong><small>/{row.slug} · {row.publication_status}</small></div><div><button onClick={()=>choosePage(row)}>Edit</button><button onClick={()=>void publishPage(row.id)} disabled={saving||row.publication_status==="published"}>Publish</button></div></article>)}</div>
    </div>}

    {tab==="Languages"&&<div className="rahgo-platform-two-col">
      <div className="rahgo-platform-card"><h3>Language catalogue</h3><label>Language code<input maxLength={10} value={langCode} onChange={e=>setLangCode(e.target.value)}/></label><label>Language name<input value={langName} onChange={e=>setLangName(e.target.value)}/></label><label>Text direction<select value={direction} onChange={e=>setDirection(e.target.value as "ltr"|"rtl")}><option value="ltr">Left to right</option><option value="rtl">Right to left</option></select></label><label className="rahgo-platform-check"><input type="checkbox" checked={enabled} onChange={e=>setEnabled(e.target.checked)}/> Enable language for visitors</label><button onClick={()=>void saveLanguage()} disabled={saving||!langCode||!langName}><Save size={14}/> Save language</button><hr/><h3>Add translation key</h3><label>Translation key<input value={translationKey} onChange={e=>setTranslationKey(e.target.value)} placeholder="home.hero.title"/></label><label>Translated text<textarea rows={4} value={translationText} onChange={e=>setTranslationText(e.target.value)}/></label><button onClick={()=>void saveTranslation()} disabled={saving||!translationKey||!translationText}><Save size={14}/> Save translation draft</button><button className="secondary" onClick={()=>void listTranslations()} disabled={loading}>Load translations for {langCode}</button></div>
      <div className="rahgo-platform-card"><h3>Translation review</h3>{rows.map(row=><article className="rahgo-platform-row" key={row.id}><div><strong>{row.translation_key}</strong><small>{row.language_code} · {row.review_status}</small><p>{row.translated_text}</p></div>{row.review_status!=="approved"&&<button onClick={()=>void approveTranslation(row.id)} disabled={saving}>Approve</button>}</article>)}</div>
    </div>}

    {tab==="Advertisements"&&<div className="rahgo-platform-two-col">
      <div className="rahgo-platform-card"><h3>Create sponsored placement</h3><label>Campaign title<input value={adTitle} onChange={e=>setAdTitle(e.target.value)}/></label><label>Sponsor name<input value={adSponsor} onChange={e=>setAdSponsor(e.target.value)}/></label><label>Target URL<input type="url" value={adUrl} onChange={e=>setAdUrl(e.target.value)} placeholder="https://sponsor.example"/></label><label>Placement<select value={adPlacement} onChange={e=>setAdPlacement(e.target.value)}><option value="homepage">Homepage</option><option value="category">Category page</option><option value="sidebar">Sidebar</option></select></label><button onClick={()=>void saveAd()} disabled={saving||!adTitle||!adUrl||!adSponsor}><Plus size={14}/> Save as draft</button></div>
      <div className="rahgo-platform-card"><h3>Sponsored placements</h3>{rows.map(row=><article className="rahgo-platform-row" key={row.id}><div><strong>{row.title}</strong><small>{row.sponsor_name} · {row.placement} · {row.status}</small></div><select value={row.status} onChange={e=>void updateAdStatus(row,e.target.value)}><option value="draft">Draft</option><option value="scheduled">Scheduled</option><option value="active">Active</option><option value="paused">Paused</option><option value="ended">Ended</option></select></article>)}</div>
    </div>}

    {tab==="Support"&&<div className="rahgo-platform-card"><h3>Support ticket queue</h3>{rows.map(row=><article className="rahgo-platform-ticket" key={row.id}><div><strong>{row.subject}</strong><small>{row.status} · {row.priority} · {row.created_at}</small><p>{row.description}</p></div><label>Status<select value={ticketStatus} onChange={e=>setTicketStatus(e.target.value)}><option value="open">Open</option><option value="in_progress">In progress</option><option value="waiting_for_user">Waiting for user</option><option value="resolved">Resolved</option><option value="closed">Closed</option></select></label><label>Priority<select value={ticketPriority} onChange={e=>setTicketPriority(e.target.value)}><option value="low">Low</option><option value="normal">Normal</option><option value="high">High</option><option value="urgent">Urgent</option></select></label><label>Reply<input value={staffReply} onChange={e=>setStaffReply(e.target.value)} placeholder="Reply to the user"/></label><button onClick={()=>void updateTicket(row)} disabled={saving}>Update ticket</button></article>)}</div>}

    {tab==="Plans"&&<div className="rahgo-platform-two-col">
      <div className="rahgo-platform-card"><h3>Create / update plan</h3><label>Plan code<input value={planCode} onChange={e=>setPlanCode(e.target.value)}/></label><label>Plan name<input value={planName} onChange={e=>setPlanName(e.target.value)}/></label><label>Audience<select value={planAudience} onChange={e=>setPlanAudience(e.target.value as "user"|"organization")}><option value="user">User</option><option value="organization">Organization</option></select></label><div className="rahgo-platform-form-row"><label>Amount<input type="number" min="0" step="0.01" value={planAmount} onChange={e=>setPlanAmount(e.target.value)}/></label><label>Currency<input maxLength={3} value={planCurrency} onChange={e=>setPlanCurrency(e.target.value)}/></label></div><label>Billing interval<select value={planInterval} onChange={e=>setPlanInterval(e.target.value)}><option value="none">None</option><option value="monthly">Monthly</option><option value="quarterly">Quarterly</option><option value="yearly">Yearly</option><option value="one_time">One time</option></select></label><label>Features JSON<textarea rows={5} value={planFeatures} onChange={e=>setPlanFeatures(e.target.value)}/></label><button onClick={()=>void savePlan()} disabled={saving||!planCode||!planName}><Save size={14}/> Save plan</button><small>Payment checkout remains unavailable until a provider, webhook secret and settlement setup are configured.</small></div>
      <div className="rahgo-platform-card"><h3>Configured plans</h3>{rows.map(row=><article className="rahgo-platform-row" key={row.id}><div><strong>{row.name} · {row.audience}</strong><small>{row.code} · {row.amount} {row.currency} / {row.billing_interval} · {row.is_active?"Active":"Inactive"}</small></div></article>)}</div>
    </div>}

    {tab==="Payments"&&<div className="rahgo-platform-card">
      <h3>Payment transactions</h3>
      <p>Only payment records confirmed by the backend are displayed here. Checkout remains disabled until a payment provider and signed webhook credentials are configured.</p>
      {rows.length===0?<p>No payment transactions have been recorded yet.</p>:rows.map(row=><article className="rahgo-platform-row" key={row.id}>
        <div><strong>{row.amount} {row.currency} · {row.status}</strong><small>{row.provider} · {row.paid_at?new Date(row.paid_at).toLocaleString(): "Payment not marked as paid"} · Ref {String(row.id).slice(0,8)}</small></div>
      </article>)}
    </div>}

    {tab==="Newsletter"&&<div className="rahgo-platform-two-col"><div className="rahgo-platform-card"><h3>Prepare newsletter campaign</h3><label>Subject<input value={newsletterSubject} onChange={e=>setNewsletterSubject(e.target.value)}/></label><label>Plain-text message<textarea rows={12} value={newsletterBody} onChange={e=>setNewsletterBody(e.target.value)}/></label><button onClick={()=>void sendNewsletter()} disabled={saving||!newsletterSubject||!newsletterBody}><Send size={14}/> Queue campaign</button><small>Only double-opt-in verified subscribers who have not unsubscribed are eligible.</small></div><div className="rahgo-platform-card"><h3>Subscriber records</h3>{rows.map(row=><article className="rahgo-platform-row" key={row.id}><div><strong>{row.email}</strong><small>{row.verified_at?"Confirmed":"Unconfirmed"} · {row.unsubscribed_at?"Unsubscribed":"Subscribed"} · consent: {row.consent_source}</small></div></article>)}</div></div>}
  </section>;
}

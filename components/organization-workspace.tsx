"use client";

import { fetchWithNetworkDiagnostics } from "@/lib/rahgo-network";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, ArrowRight, Building2, CheckCircle2, LoaderCircle, Plus, RefreshCw } from "lucide-react";
import { studyDestinations, opportunityModules } from "@/config/platform-catalog";

type Organization={id:string;name:string;slug:string;organization_type:string;country_code?:string|null;city?:string|null;website_url?:string|null;verification_status:string};
type Mode="register"|"dashboard"|"opportunities";

export function OrganizationWorkspace({mode}:{mode:Mode}) {
  const router=useRouter();
  const apiBase=(process.env.NEXT_PUBLIC_RAHGO_API_URL||"").replace(/\/$/,"");
  const [items,setItems]=useState<Organization[]>([]);
  const [selected,setSelected]=useState("");
  const [loading,setLoading]=useState(mode!=="register");
  const [saving,setSaving]=useState(false);
  const [error,setError]=useState("");
  const [notice,setNotice]=useState("");

  const [name,setName]=useState("");const [orgType,setOrgType]=useState("employer");const [country,setCountry]=useState("");const [city,setCity]=useState("");const [website,setWebsite]=useState("");const [domain,setDomain]=useState("");
  const [listingTitle,setListingTitle]=useState("");const [kind,setKind]=useState("job");const [subcategory,setSubcategory]=useState("");const [description,setDescription]=useState("");const [officialUrl,setOfficialUrl]=useState("");const [applicationUrl,setApplicationUrl]=useState("");const [deadline,setDeadline]=useState("");const [duration,setDuration]=useState("");const [workArrangement,setWorkArrangement]=useState("onsite");const [employmentType,setEmploymentType]=useState("full_time");const [funding,setFunding]=useState("");

  const request=useCallback(async(path:string,options:RequestInit={})=>{
    if(!apiBase)throw new Error("RAHGO API is not connected to this website yet.");
    const response=await fetchWithNetworkDiagnostics(apiBase+path,{...options,credentials:"include",headers:{"Accept":"application/json",...(options.body?{"Content-Type":"application/json"}:{}),...(options.headers||{})}});
    const data=await response.json().catch(()=>({}));
    if(!response.ok)throw new Error(data.detail||"Organization request failed with HTTP "+response.status+".");
    return data;
  },[apiBase]);

  const load=useCallback(async()=>{
    setLoading(true);setError("");
    try{
      const data=await request("/api/v1/organizations/me");
      const rows:Organization[]=data||[];
      setItems(rows);
      if(!selected&&rows.length)setSelected(rows[0].id);
    }catch(reason){setError(reason instanceof Error?reason.message:"Could not load organization records.");}
    finally{setLoading(false);}
  },[request,selected]);

  useEffect(()=>{if(mode!=="register"&&apiBase)void load();else if(!apiBase)setLoading(false);},[mode,apiBase,load]);

  const register=async(event:React.FormEvent<HTMLFormElement>)=>{
    event.preventDefault();setSaving(true);setError("");setNotice("");
    try{
      const data=await request("/api/v1/organizations",{method:"POST",body:JSON.stringify({
        name,organization_type:orgType,country_code:country||null,city:city||null,
        website_url:website,official_domain:domain.trim().toLowerCase()
      })});
      setNotice("Organization submitted. Its domain is awaiting administrator verification.");
      setItems(rows=>[data,...rows]);setSelected(data.id);router.push("/organization/dashboard");router.refresh();
    }catch(reason){setError(reason instanceof Error?reason.message:"Organization registration failed.");}
    finally{setSaving(false);}
  };

  const submitListing=async(event:React.FormEvent<HTMLFormElement>)=>{
    event.preventDefault();setSaving(true);setError("");setNotice("");
    if(!selected){setError("Register or select an organization first.");setSaving(false);return;}
    try{
      const data=await request("/api/v1/organizations/"+selected+"/listings",{method:"POST",body:JSON.stringify({
        title:listingTitle,kind,subcategory:subcategory||null,country_code:country||null,city:city||null,
        description,official_url:officialUrl,application_url:applicationUrl||null,
        deadline:deadline?new Date(deadline).toISOString():null,deadline_timezone:Intl.DateTimeFormat().resolvedOptions().timeZone,
        duration_text:duration||null,employment_type:employmentType,work_arrangement:workArrangement,
        funding_type:funding||null
      })});
      setNotice("Listing submitted. It is pending administrator review and is not publicly visible.");
      setListingTitle("");setDescription("");setOfficialUrl("");setApplicationUrl("");setDeadline("");setDuration("");
    }catch(reason){setError(reason instanceof Error?reason.message:"Listing submission failed.");}
    finally{setSaving(false);}
  };

  if(!apiBase)return <div className="rahgo-organization-state"><AlertCircle size={20}/><div><strong>Organization API is not connected.</strong><p>These forms require the FastAPI URL, database and an active user session. No organization details will be sent until the API is configured.</p></div></div>;
  if(mode!=="register"&&loading)return <div className="rahgo-organization-state"><LoaderCircle className="rahgo-feed-spin" size={17}/> Loading organization workspace…</div>;

  return <section className="rahgo-organization-workspace">
    {error&&<div className="rahgo-organization-alert error"><AlertCircle size={15}/>{error}</div>}
    {notice&&<div className="rahgo-organization-alert success"><CheckCircle2 size={15}/>{notice}</div>}
    {mode==="register"&&<form className="rahgo-organization-form" onSubmit={register}>
      <div><h2>Register an organization</h2><p>Use your official organization website. A RAHGO administrator will review the domain before listings can be published.</p></div>
      <label>Organization name<input required minLength={2} maxLength={240} value={name} onChange={e=>setName(e.target.value)} placeholder="Official registered organization name"/></label>
      <div className="rahgo-org-form-grid">
        <label>Organization type<select value={orgType} onChange={e=>setOrgType(e.target.value)}><option value="employer">Employer</option><option value="university">University / education provider</option><option value="government">Government department</option><option value="ngo">NGO / non-profit</option><option value="research">Research institute</option><option value="funder">Scholarship / grant provider</option></select></label>
        <label>Country<select value={country} onChange={e=>setCountry(e.target.value)}><option value="">Select country</option>{studyDestinations.map(x=><option key={x.code} value={x.code}>{x.name}</option>)}</select></label>
      </div>
      <div className="rahgo-org-form-grid">
        <label>City (optional)<input value={city} onChange={e=>setCity(e.target.value)} maxLength={120}/></label>
        <label>Official website<input required type="url" value={website} onChange={e=>setWebsite(e.target.value)} placeholder="https://example.org"/></label>
      </div>
      <label>Official domain<input required value={domain} onChange={e=>setDomain(e.target.value)} placeholder="example.org"/><small>Enter the website hostname only, without https:// or a page path.</small></label>
      <button type="submit" disabled={saving||!name||!website||!domain}>{saving?<><LoaderCircle size={15}/> Submitting…</>:<>Submit for verification <ArrowRight size={15}/></>}</button>
    </form>}
    {mode==="dashboard"&&<div className="rahgo-organization-dashboard">
      <div className="rahgo-organization-head"><div><h2>Your organizations</h2><p>Manage profiles and review status.</p></div><a href="/organization/register"><Plus size={14}/> Register organization</a></div>
      {!items.length?<div className="rahgo-organization-state"><Building2 size={20}/><div><strong>No organization registered yet.</strong><p>Register your organization to submit an opportunity for review.</p><a href="/organization/register">Register an organization <ArrowRight size={13}/></a></div></div>:
      <div className="rahgo-organization-grid">{items.map(item=><article key={item.id}><div className="rahgo-org-card-icon"><Building2 size={19}/></div><h3>{item.name}</h3><p>{[item.city,item.country_code].filter(Boolean).join(", ")||"Location not provided"}</p><span className={"rahgo-org-status "+(item.verification_status==="verified"?"verified":"pending")}>{item.verification_status.replace("_"," ")}</span><small>{item.website_url}</small><button onClick={()=>{setSelected(item.id);router.push("/organization/opportunities");}}>Submit a listing <ArrowRight size={13}/></button></article>)}</div>}
    </div>}
    {mode==="opportunities"&&<form className="rahgo-organization-form" onSubmit={submitListing}>
      <div><h2>Submit an opportunity</h2><p>Submissions must use your organization's official website or a verified subdomain. All records remain private until the RAHGO review is complete.</p></div>
      <label>Organization<select required value={selected} onChange={e=>setSelected(e.target.value)}><option value="">Select organization</option>{items.map(x=><option key={x.id} value={x.id}>{x.name} · {x.verification_status}</option>)}</select></label>
      <div className="rahgo-org-form-grid">
        <label>Opportunity title<input required minLength={4} maxLength={320} value={listingTitle} onChange={e=>setListingTitle(e.target.value)}/></label>
        <label>Opportunity category<select value={kind} onChange={e=>setKind(e.target.value)}>{opportunityModules.map(x=><option key={x.kind} value={x.kind}>{x.title}</option>)}</select></label>
      </div>
      <label>Subcategory<input value={subcategory} onChange={e=>setSubcategory(e.target.value)} placeholder="Optional category detail"/></label>
      <label>Description<textarea required minLength={30} maxLength={20000} rows={6} value={description} onChange={e=>setDescription(e.target.value)} placeholder="Describe the opportunity and eligibility accurately."/></label>
      <div className="rahgo-org-form-grid"><label>Country<select value={country} onChange={e=>setCountry(e.target.value)}><option value="">Use organization country</option>{studyDestinations.map(x=><option key={x.code} value={x.code}>{x.name}</option>)}</select></label><label>City<input value={city} onChange={e=>setCity(e.target.value)} maxLength={140}/></label></div>
      <label>Official listing URL<input required type="url" value={officialUrl} onChange={e=>setOfficialUrl(e.target.value)} placeholder="https://your-domain.example/opportunity"/></label>
      <label>Application URL (optional)<input type="url" value={applicationUrl} onChange={e=>setApplicationUrl(e.target.value)}/></label>
      <div className="rahgo-org-form-grid"><label>Deadline<input type="datetime-local" value={deadline} onChange={e=>setDeadline(e.target.value)}/></label><label>Duration<input value={duration} onChange={e=>setDuration(e.target.value)} maxLength={140} placeholder="e.g. 6 months"/></label></div>
      <div className="rahgo-org-form-grid"><label>Employment type<select value={employmentType} onChange={e=>setEmploymentType(e.target.value)}><option value="full_time">Full-time</option><option value="part_time">Part-time</option><option value="contract">Contract</option><option value="internship">Internship</option><option value="temporary">Temporary</option><option value="freelance">Freelance</option></select></label><label>Work arrangement<select value={workArrangement} onChange={e=>setWorkArrangement(e.target.value)}><option value="onsite">On-site</option><option value="hybrid">Hybrid</option><option value="remote">Remote</option></select></label></div>
      <label>Funding / compensation (optional)<input value={funding} onChange={e=>setFunding(e.target.value)} maxLength={80} placeholder="Only state what the official listing confirms"/></label>
      <button type="submit" disabled={saving||!selected||!listingTitle||description.length<30||!officialUrl}>{saving?<><LoaderCircle size={15}/> Submitting…</>:<>Submit for admin review <ArrowRight size={15}/></>}</button>
    </form>}
  </section>;
}

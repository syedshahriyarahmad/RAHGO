"use client";

import { fetchWithNetworkDiagnostics } from "@/lib/rahgo-network";

import { useCallback, useEffect, useState, type FormEvent, type ChangeEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BellRing, Bookmark, CalendarClock, CheckCircle2, CircleAlert, FileText, LoaderCircle, LogOut, RefreshCw, Search, Settings2, UserRound, Download, Trash2, ShieldCheck, Home, Compass, LayoutDashboard, GraduationCap, BriefcaseBusiness, ChevronRight, Globe2, CreditCard, HelpCircle, Bell, Building2, BookOpen, CalendarDays, Sparkles, SlidersHorizontal, ArrowUpRight } from "lucide-react";
import { studyDestinations, launchLanguages } from "@/config/platform-catalog";

type Me={id:string;full_name:string;email:string;country_code?:string|null;preferred_language:string};
type Overview={saved_opportunities:number;applications:number;reminders:number;active_alerts:number;upcoming_deadlines:number};
type Opportunity={id:string;title:string;slug:string;kind:string;provider_name?:string|null;country_code?:string|null;deadline?:string|null;description?:string|null;eligibility_summary?:string|null;official_url:string;verification_status?:string};
type Saved={saved_at:string;opportunity:Opportunity};
type Application={id:string;opportunity_id:string;status:string;personal_deadline?:string|null;applied_at?:string|null;notes?:string|null;opportunity:Opportunity};
type Alert={id:string;query_payload:Record<string,unknown>;frequency:string;is_active:boolean;created_at:string};
type Document={id:string;application_id?:string|null;filename:string;mime_type:string;size_bytes:number;document_type:string;upload_status:string;scan_status:string;uploaded_at:string;scanned_at?:string|null;download_available:boolean};
type Notification={id:string;type:string;title:string;body:string;read_at?:string|null;created_at:string};
type Reminder={id:string;application_id:string;remind_at:string;message:string;sent_at?:string|null};
type Profile={user_id:string;nationality_code?:string|null;education_level?:string|null;institution_name?:string|null;graduation_year?:number|null;field_of_study?:string|null;experience_years?:number|null;skills?:string[];languages?:string[];preferred_countries?:string[];discovery_preferences?:Record<string,unknown>};

const statuses=["interested","planning_to_apply","preparing_documents","applied","under_review","interview","accepted","rejected","withdrawn"];
const statusLabel=(value:string)=>value.replaceAll("_"," ").replace(/\b\w/g,letter=>letter.toUpperCase());

export function UserDashboard(){
  const router=useRouter();
  const api=(process.env.NEXT_PUBLIC_RAHGO_API_URL||"").replace(/\/$/,"");
  const [user,setUser]=useState<Me|null>(null);
  const [overview,setOverview]=useState<Overview|null>(null);
  const [tab,setTab]=useState<"Overview"|"Explore"|"Saved"|"Applications"|"Documents"|"Profile"|"Education"|"Alerts"|"Notifications"|"Calendar"|"Settings">("Overview");
  const [exploreResults,setExploreResults]=useState<Opportunity[]>([]);
  const [exploreTotal,setExploreTotal]=useState(0);
  const [exploreQuery,setExploreQuery]=useState("");
  const [exploreKind,setExploreKind]=useState("all");
  const [selectedOpportunity,setSelectedOpportunity]=useState<Opportunity|null>(null);
  const [saved,setSaved]=useState<Saved[]>([]);
  const [applications,setApplications]=useState<Application[]>([]);
  const [alerts,setAlerts]=useState<Alert[]>([]);
  const [documents,setDocuments]=useState<Document[]>([]);
  const [notifications,setNotifications]=useState<Notification[]>([]);
  const [reminders,setReminders]=useState<Reminder[]>([]);
  const [reminderInputs,setReminderInputs]=useState<Record<string,{at:string;message:string}>>({});
  const [documentType,setDocumentType]=useState("cv");
  const [profile,setProfile]=useState<Profile|null>(null);
  const [name,setName]=useState("");
  const [country,setCountry]=useState("");
  const [language,setLanguage]=useState("en");
  const [education,setEducation]=useState("");
  const [institution,setInstitution]=useState("");
  const [graduation,setGraduation]=useState("");
  const [field,setField]=useState("");
  const [experience,setExperience]=useState("");
  const [skills,setSkills]=useState("");
  const [preferredCountries,setPreferredCountries]=useState<string[]>([]);
  const [alertQuery,setAlertQuery]=useState("");
  const [alertFrequency,setAlertFrequency]=useState("daily");
  const [loading,setLoading]=useState(true);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [notice,setNotice]=useState("");
  const [accountMenuOpen,setAccountMenuOpen]=useState(false);

  const request=useCallback(async(path:string,options:RequestInit={})=>{
    if(!api)throw new Error("RAHGO API is not configured.");
    const response=await fetchWithNetworkDiagnostics(api+path,{...options,credentials:"include",headers:{"Accept":"application/json",...(options.body?{"Content-Type":"application/json"}:{}),...(options.headers||{})}});
    const data=await response.json().catch(()=>({}));
    if(!response.ok)throw new Error(typeof data.detail==="string"?data.detail:"Request failed with HTTP "+response.status+".");
    return data;
  },[api]);

  const load=useCallback(async()=>{
    setLoading(true);setError("");
    try{
      const [me,stats,documentRows,profileRow]=await Promise.all([request("/api/v1/auth/me"),request("/api/v1/dashboard/overview"),request("/api/v1/documents"),request("/api/v1/users/me/profile")]);
      setUser(me);setOverview({...stats,documents_uploaded:(documentRows.items||[]).length} as Overview & {documents_uploaded:number});setDocuments(documentRows.items||[]);setProfile(profileRow);setName(me.full_name);setCountry(me.country_code||"");setLanguage(me.preferred_language||"en");
    }catch(e){
      const message=e instanceof Error?e.message:"Could not load your account.";
      if(message.toLowerCase().includes("authentication")||message.includes("401"))router.replace("/login");
      else setError(message);
    }finally{setLoading(false);}
  },[request,router]);

  const loadTab=useCallback(async(selected:typeof tab,exploreFilters?:{q:string;kind:string})=>{
    setBusy(true);setError("");
    try{
      if(selected==="Explore"){const params=new URLSearchParams({page:"1",page_size:"30",open_now:"true"});if(exploreFilters?.q.trim())params.set("q",exploreFilters.q.trim());if(exploreFilters?.kind&&exploreFilters.kind!=="all")params.set("kind",exploreFilters.kind);const v=await request("/api/v1/opportunities?"+params.toString());setExploreResults(v.items||[]);setExploreTotal(Number(v.total||0));}
      if(selected==="Saved"){const v=await request("/api/v1/users/me/saved");setSaved(v.items||[]);}
      if(selected==="Applications"||selected==="Calendar"){
        const [applicationRows,reminderRows]=await Promise.all([request("/api/v1/applications"),request("/api/v1/users/me/reminders")]);
        setApplications(applicationRows);setReminders(reminderRows.items||[]);
      }
      if(selected==="Profile"||selected==="Education"||selected==="Settings"){
        const v=await request("/api/v1/users/me/profile");
        setProfile(v);
        if(v){
          setEducation(v.education_level||"");setInstitution(v.institution_name||"");setGraduation(v.graduation_year?String(v.graduation_year):"");
          setField(v.field_of_study||"");setExperience(v.experience_years===null||v.experience_years===undefined?"":String(v.experience_years));
          setSkills((v.skills||[]).join(", "));setPreferredCountries(v.preferred_countries||[]);
        }
      }
      if(selected==="Alerts"){const v=await request("/api/v1/users/me/alerts");setAlerts(v.items||[]);}
      if(selected==="Documents"){const v=await request("/api/v1/documents");setDocuments(v.items||[]);setOverview(current=>current?({...current,documents_uploaded:(v.items||[]).length} as Overview & {documents_uploaded:number}):current);}
      if(selected==="Notifications"){const v=await request("/api/v1/notifications");setNotifications(v.items||[]);}
    }catch(e){setError(e instanceof Error?e.message:"Could not load dashboard data.");}
    finally{setBusy(false);}
  },[request]);

  useEffect(()=>{void load();},[load]);
  useEffect(()=>{if(user&&tab!=="Overview")void loadTab(tab);},[user,tab,loadTab]);

  const trackOpportunity=async(opportunity:Opportunity)=>{
    setBusy(true);setError("");setNotice("");
    try{await request("/api/v1/applications",{method:"POST",body:JSON.stringify({opportunity_id:opportunity.id,status:"preparing_documents"})});setNotice("Opportunity added to My Applications. You can track its progress there.");await loadTab("Applications");await load();}
    catch(e){const message=e instanceof Error?e.message:"Could not add this opportunity to your applications.";setError(message.toLowerCase().includes("already exists")?"This opportunity is already in your application tracker.":message);}
    finally{setBusy(false);}
  };

  const changeStatus=async(id:string,status:string)=>{
    setBusy(true);setError("");setNotice("");
    try{await request("/api/v1/applications/"+id,{method:"PATCH",body:JSON.stringify({status})});setNotice("Application status updated.");await loadTab("Applications");await load();}
    catch(e){setError(e instanceof Error?e.message:"Could not update application.");}
    finally{setBusy(false);}
  };

  const setReminderInput=(applicationId:string,field:"at"|"message",value:string)=>{
    setReminderInputs(current=>({...current,[applicationId]:{at:current[applicationId]?.at||"",message:current[applicationId]?.message||"",[field]:value}}));
  };
  const createReminder=async(applicationId:string)=>{
    const values=reminderInputs[applicationId];
    if(!values?.at||!values.message?.trim()){setError("Choose a reminder date and enter a message.");return;}
    const remindAt=new Date(values.at);
    if(Number.isNaN(remindAt.getTime())||remindAt<=new Date()){setError("Reminder time must be in the future.");return;}
    setBusy(true);setError("");setNotice("");
    try{
      await request("/api/v1/applications/"+applicationId+"/reminders",{method:"POST",body:JSON.stringify({remind_at:remindAt.toISOString(),message:values.message.trim()})});
      setReminderInputs(current=>({...current,[applicationId]:{at:"",message:""}}));
      setNotice("Reminder scheduled. It will appear in your notifications when due.");
      await loadTab("Applications");await load();
    }catch(e){setError(e instanceof Error?e.message:"Could not schedule reminder.");}
    finally{setBusy(false);}
  };
  const deleteReminder=async(reminder:Reminder)=>{
    setBusy(true);setError("");setNotice("");
    try{
      await request("/api/v1/applications/"+reminder.application_id+"/reminders/"+reminder.id,{method:"DELETE"});
      setNotice("Reminder removed.");await loadTab("Applications");await load();
    }catch(e){setError(e instanceof Error?e.message:"Could not delete reminder.");}
    finally{setBusy(false);}
  };

  const removeSaved=async(id:string)=>{
    setBusy(true);setError("");
    try{await request("/api/v1/users/me/saved/"+id,{method:"DELETE"});setNotice("Saved opportunity removed.");await loadTab("Saved");await load();}
    catch(e){setError(e instanceof Error?e.message:"Could not remove saved opportunity.");}
    finally{setBusy(false);}
  };
  const saveProfile=async(event:FormEvent<HTMLFormElement>)=>{
    event.preventDefault();setBusy(true);setError("");setNotice("");
    const payload={
      country_code:country||null,preferred_language:language,nationality_code:profile?.nationality_code||null,education_level:education||null,institution_name:institution||null,
      graduation_year:graduation?Number(graduation):null,field_of_study:field||null,
      experience_years:experience?Number(experience):null,
      skills:skills.split(",").map(v=>v.trim()).filter(Boolean),
      preferred_countries:preferredCountries,
    };
    try{await request("/api/v1/users/me/profile",{method:"PATCH",body:JSON.stringify(payload)});setNotice("Profile saved.");await loadTab("Profile");}
    catch(e){setError(e instanceof Error?e.message:"Could not save profile.");}
    finally{setBusy(false);}
  };
  const createAlert=async(event:React.FormEvent<HTMLFormElement>)=>{
    event.preventDefault();if(!alertQuery.trim()){setError("Enter a keyword or topic for this alert.");return;}
    setBusy(true);setError("");
    try{await request("/api/v1/users/me/alerts",{method:"POST",body:JSON.stringify({query_payload:{q:alertQuery.trim()},frequency:alertFrequency})});setAlertQuery("");setNotice("Search alert created.");await loadTab("Alerts");await load();}
    catch(e){setError(e instanceof Error?e.message:"Could not create alert.");}
    finally{setBusy(false);}
  };
  const deleteAlert=async(id:string)=>{
    setBusy(true);
    try{await request("/api/v1/users/me/alerts/"+id,{method:"DELETE"});setNotice("Alert deleted.");await loadTab("Alerts");await load();}
    catch(e){setError(e instanceof Error?e.message:"Could not delete alert.");}
    finally{setBusy(false);}
  };

  const uploadDocument=async(event:ChangeEvent<HTMLInputElement>)=>{
    const file=event.target.files?.[0];
    event.target.value="";
    if(!file)return;
    setBusy(true);setError("");setNotice("");
    try{
      const requestData=await request("/api/v1/documents/upload-url",{
        method:"POST",
        body:JSON.stringify({
          filename:file.name,
          mime_type:file.type,
          file_size_bytes:file.size,
          document_type:documentType,
        }),
      });
      const upload=await fetchWithNetworkDiagnostics(requestData.upload_url,{
        method:"PUT",
        headers:requestData.upload_headers,
        body:file,
      });
      if(!upload.ok)throw new Error("The private storage service rejected the upload (HTTP "+upload.status+"). Check the storage CORS and encryption configuration.");
      await request(requestData.complete_endpoint,{method:"POST"});
      setNotice("Document uploaded. It is private and remains unavailable until malware scanning finishes.");
      await loadTab("Documents");
    }catch(e){setError(e instanceof Error?e.message:"Document upload failed.");}
    finally{setBusy(false);}
  };
  const downloadDocument=async(id:string)=>{
    setBusy(true);setError("");
    try{
      const result=await request("/api/v1/documents/"+id+"/download");
      window.open(result.download_url,"_blank","noopener,noreferrer");
    }catch(e){setError(e instanceof Error?e.message:"Document download failed.");}
    finally{setBusy(false);}
  };
  const deleteDocument=async(id:string)=>{
    if(!window.confirm("Delete this private document permanently?"))return;
    setBusy(true);setError("");
    try{await request("/api/v1/documents/"+id,{method:"DELETE"});setNotice("Document deleted.");await loadTab("Documents");}
    catch(e){setError(e instanceof Error?e.message:"Document deletion failed.");}
    finally{setBusy(false);}
  };
  const markNotificationRead=async(id:string)=>{
    setBusy(true);setError("");
    try{await request("/api/v1/notifications/"+id+"/read",{method:"POST"});await loadTab("Notifications");}
    catch(e){setError(e instanceof Error?e.message:"Could not update notification.");}
    finally{setBusy(false);}
  };

  const logout=async()=>{
    try{await request("/api/v1/auth/logout",{method:"POST"});}catch{}
    router.replace("/login");
  };
  const deadline=(value?:string|null)=>value?new Date(value).toLocaleString():"Not provided";

  if(!api)return <div className="rahgo-user-dashboard-state"><CircleAlert size={20}/><strong>Account service is not connected.</strong><p>Configure NEXT_PUBLIC_RAHGO_API_URL and deploy PostgreSQL plus the FastAPI service before using this dashboard.</p></div>;
  if(loading)return <div className="rahgo-user-dashboard-state"><RefreshCw size={18} className="rahgo-feed-spin"/> Loading your workspace…</div>;
  if(!user)return <div className="rahgo-user-dashboard-state"><CircleAlert size={18}/><strong>Sign in required</strong><p>{error||"Your account could not be loaded."}</p><Link href="/login">Go to login</Link></div>;

  const dashboardNav=[
    {label:"Overview",icon:LayoutDashboard,tab:"Overview" as const},
    {label:"My Profile",icon:UserRound,tab:"Profile" as const},
    {label:"My Education",icon:GraduationCap,tab:"Education" as const},
    {label:"My Documents",icon:FileText,tab:"Documents" as const},
    {label:"Explore Opportunities",icon:Compass,tab:"Explore" as const},
    {label:"Recommended for Me",icon:Sparkles,href:"/search"},
    {label:"Saved Opportunities",icon:Bookmark,tab:"Saved" as const},
    {label:"My Applications",icon:BriefcaseBusiness,tab:"Applications" as const},
    {label:"Application Calendar",icon:CalendarDays,tab:"Calendar" as const},
    {label:"Universities",icon:Building2,href:"/study-abroad"},
    {label:"Career Services",icon:BookOpen,href:"/resources"},
    {label:"Notifications",icon:Bell,tab:"Notifications" as const},
    {label:"Billing & Subscription",icon:CreditCard,href:"/pricing"},
    {label:"Help & Support",icon:HelpCircle,href:"/help"},
    {label:"Settings",icon:SlidersHorizontal,tab:"Settings" as const},
  ];
  const activeTab=(value:string)=>tab===value;
  const profileChecks=[
    Boolean(user.full_name),Boolean(profile?.nationality_code),
    Boolean(profile?.education_level),Boolean(profile?.field_of_study),
    Boolean(profile?.skills?.length),Boolean(profile?.preferred_countries?.length),
    documents.length>0,
  ];
  const profileProgress=Math.round(profileChecks.filter(Boolean).length/profileChecks.length*100);

  return <div className="rahgo-workspace">
    <aside className="rahgo-workspace-sidebar">
      <Link href="/" className="rahgo-workspace-brand"><span className="rahgo-workspace-brand-mark">R</span><span>RAHGO<small>STUDENT WORKSPACE</small></span></Link>
      <div className="rahgo-workspace-user"><span className="rahgo-workspace-avatar">{user.full_name.split(" ").map(part=>part[0]).slice(0,2).join("").toUpperCase()}</span><span><strong>{user.full_name}</strong><small>{user.email}</small></span></div>
      <span className="rahgo-workspace-nav-label">STUDENT MENU</span>
      <nav className="rahgo-workspace-nav rahgo-workspace-nav-full" aria-label="Student workspace">
        {dashboardNav.map(({label,icon:Icon,tab:target,href})=>href?<Link key={label} href={href}><Icon size={16}/><span>{label}</span><ChevronRight size={13}/></Link>:<button key={label} type="button" className={activeTab(target!)?"active":""} onClick={()=>setTab(target!)}><Icon size={16}/><span>{label}</span></button>)}
      </nav>
      <div className="rahgo-workspace-sidebar-bottom"><button type="button" onClick={()=>setTab("Explore")}><Compass size={14}/> Explore opportunities</button><button onClick={logout}><LogOut size={15}/> Logout</button></div>
    </aside>
    <main className="rahgo-workspace-main">
      <header className="rahgo-workspace-topbar"><div><span>RAHGO · STUDENT WORKSPACE</span><h1>{tab==="Overview"?"Welcome back, "+user.full_name.split(" ")[0]:tab}</h1><p>Your next opportunity starts here. Discover, prepare and keep everything organised.</p></div><div className="rahgo-workspace-top-actions"><button type="button" onClick={()=>setTab("Explore")}><Search size={15}/> Explore opportunities</button><button type="button" aria-label="Notifications" onClick={()=>setTab("Notifications")}><Bell size={16}/></button><label className="rahgo-workspace-language"><Globe2 size={14}/><select aria-label="Preferred language" value={language} onChange={async e=>{setLanguage(e.target.value);try{await request("/api/v1/users/me/profile",{method:"PATCH",body:JSON.stringify({preferred_language:e.target.value})});setNotice("Language preference saved.");}catch(err){setError(err instanceof Error?err.message:"Could not save language.");}}}>{launchLanguages.map(l=><option key={l.code} value={l.code}>{l.name}</option>)}</select></label><div className="rahgo-workspace-account"><button type="button" onClick={()=>setAccountMenuOpen(v=>!v)}><span className="rahgo-workspace-avatar small">{user.full_name.split(" ").map(part=>part[0]).slice(0,2).join("").toUpperCase()}</span>{user.full_name.split(" ")[0]}<ChevronRight size={13}/></button>{accountMenuOpen&&<div><button onClick={()=>{setTab("Profile");setAccountMenuOpen(false)}}>My profile</button><button onClick={()=>{setTab("Settings");setAccountMenuOpen(false)}}>Settings</button><button onClick={logout}>Logout</button></div>}</div></div></header>
      {error&&<div className="rahgo-user-alert error"><CircleAlert size={15}/>{error}</div>}
      {notice&&<div className="rahgo-user-alert success"><CheckCircle2 size={15}/>{notice}</div>}
      {tab==="Overview"&&overview&&<section className="rahgo-workspace-overview">
        <div className="rahgo-workspace-welcome"><div><span>YOUR NEXT STEP STARTS HERE</span><h2>Make your next move count.</h2><p>Discover verified opportunities, save the ones you like, and keep every application organised.</p><button type="button" className="rahgo-workspace-explore-cta" onClick={()=>{setSelectedOpportunity(null);setTab("Explore");}}><Compass size={17}/> Explore opportunities <ChevronRight size={15}/></button></div><div className="rahgo-workspace-welcome-art"><GraduationCap size={74}/><span>Discover · Prepare · Grow</span></div></div>
        <div className="rahgo-workspace-stat-grid">
          {Object.entries({"Saved opportunities":overview.saved_opportunities,"Applications in progress":overview.applications,"Upcoming deadlines":overview.upcoming_deadlines,"Documents uploaded":(overview as Overview & {documents_uploaded?:number}).documents_uploaded||0}).map(([label,value])=><article key={label}><span>{label}</span><strong>{value}</strong><small>{value===0?"Ready when you are":"Your account activity"}</small></article>)}
        </div>
        <section className="rahgo-workspace-profile-progress"><div><span>PROFILE COMPLETION</span><strong>{profileProgress}%</strong><p>Complete your profile to get more relevant opportunity matches. You can explore RAHGO without finishing every field.</p><div className="rahgo-workspace-progress-track"><i style={{width:profileProgress+"%"}}/></div></div><button onClick={()=>setTab("Profile")}>Complete my profile <ChevronRight size={15}/></button></section><div className="rahgo-workspace-section-title"><div><span>QUICK ACTIONS</span><h2>What would you like to do?</h2></div></div>
        <div className="rahgo-workspace-action-grid">
          <button onClick={()=>{setSelectedOpportunity(null);setTab("Explore");}}><span className="action-icon blue"><Search size={20}/></span><strong>Explore opportunities</strong><small>Search scholarships, admissions and careers</small><ChevronRight size={17}/></button>
          <button onClick={()=>setTab("Profile")}><span className="action-icon teal"><UserRound size={20}/></span><strong>Complete your profile</strong><small>Add skills and study preferences</small><ChevronRight size={17}/></button>
          <button onClick={()=>setTab("Saved")}><span className="action-icon violet"><Bookmark size={20}/></span><strong>My saved opportunities</strong><small>Open the opportunities you bookmarked</small><ChevronRight size={17}/></button>
          <button onClick={()=>setTab("Applications")}><span className="action-icon blue"><CalendarClock size={20}/></span><strong>Track applications</strong><small>Update status and manage deadlines</small><ChevronRight size={17}/></button>
          <button onClick={()=>setTab("Documents")}><span className="action-icon teal"><FileText size={20}/></span><strong>Upload documents</strong><small>Keep private application files organised</small><ChevronRight size={17}/></button>
          <button onClick={()=>setTab("Education")}><span className="action-icon violet"><GraduationCap size={20}/></span><strong>Add education</strong><small>Update your primary qualification</small><ChevronRight size={17}/></button>
        </div>
        <div className="rahgo-workspace-bottom-grid">
          <section className="rahgo-workspace-panel"><div><h2>Quick setup</h2><p>Three useful actions to get started.</p></div><button onClick={()=>setTab("Profile")}><CheckCircle2 size={16}/> Complete your profile <ChevronRight size={15}/></button><button type="button" onClick={()=>{setSelectedOpportunity(null);setTab("Explore");}}><Compass size={16}/> Explore opportunities <ChevronRight size={15}/></button><button onClick={()=>setTab("Alerts")}><BellRing size={16}/> Create an opportunity alert <ChevronRight size={15}/></button></section>
          <section className="rahgo-workspace-panel"><div><h2>Your activity</h2><p>A live summary of your workspace.</p></div><p><Bookmark size={15}/> {overview.saved_opportunities} saved opportunities</p><p><BriefcaseBusiness size={15}/> {overview.applications} tracked applications</p><p><CalendarClock size={15}/> {overview.upcoming_deadlines} upcoming deadlines</p></section>
        </div>
      </section>}
    {tab==="Explore"&&<section className="rahgo-user-data-card rahgo-dashboard-explore">
      <div className="rahgo-user-section-heading"><Compass size={19}/><div><h2>Explore opportunities</h2><p>Search verified public opportunities without leaving your student workspace. Select a listing to review its details and application source.</p></div></div>
      <p className="rahgo-dashboard-explore-count">Showing {exploreResults.length} of {exploreTotal} currently open, verified opportunities</p>
      <form className="rahgo-dashboard-explore-search" onSubmit={event=>{event.preventDefault();setSelectedOpportunity(null);void loadTab("Explore",{q:exploreQuery,kind:exploreKind});}}>
        <input value={exploreQuery} onChange={e=>setExploreQuery(e.target.value)} placeholder="Search jobs, internships, scholarships…" aria-label="Search opportunities"/>
        <select value={exploreKind} onChange={e=>setExploreKind(e.target.value)} aria-label="Opportunity category"><option value="all">All categories</option><option value="job">Jobs</option><option value="internship">Internships</option><option value="scholarship">Scholarships</option><option value="fellowship">Fellowships</option><option value="grant">Grants</option><option value="research">Research</option><option value="admission">Admissions</option></select>
        <button type="submit" disabled={busy}><Search size={15}/> Search</button>
      </form>
      {selectedOpportunity?<div className="rahgo-dashboard-opportunity-detail">
        <button type="button" className="rahgo-dashboard-back" onClick={()=>setSelectedOpportunity(null)}>← Back to results</button>
        <span className="rahgo-dashboard-kind">{statusLabel(selectedOpportunity.kind)}</span>
        <h3>{selectedOpportunity.title}</h3>
        <p>{selectedOpportunity.provider_name||"Provider not specified"} · {selectedOpportunity.country_code||"Location not specified"}</p>
        <p>{selectedOpportunity.description||"The provider has not supplied a description."}</p>
        {selectedOpportunity.eligibility_summary&&<div><strong>Eligibility</strong><p>{selectedOpportunity.eligibility_summary}</p></div>}
        <p><strong>Deadline:</strong> {deadline(selectedOpportunity.deadline)}</p>
        <p><strong>Verification:</strong> {selectedOpportunity.verification_status||"Status not provided"}</p>
        <div className="rahgo-dashboard-apply-actions">
          <button type="button" onClick={()=>void trackOpportunity(selectedOpportunity)} disabled={busy}><Bookmark size={15}/> Add to My Applications</button>
          <a href={selectedOpportunity.official_url} target="_blank" rel="noopener noreferrer">Apply on official site <ArrowUpRight size={15}/></a>
        </div>
        <small>RAHGO keeps your application records and profile here. The official provider receives applications on its own website; RAHGO cannot submit an external provider form on your behalf.</small>
      </div>:busy?<p>Loading opportunities…</p>:exploreResults.length===0?<p>No verified opportunities match this search yet. Try another keyword or category.</p>:<div className="rahgo-dashboard-opportunity-list">{exploreResults.map(opportunity=><article className="rahgo-dashboard-opportunity-card" key={opportunity.id}>
        <div><span className="rahgo-dashboard-kind">{statusLabel(opportunity.kind)}</span><h3>{opportunity.title}</h3><p>{opportunity.provider_name||"Provider not specified"} · {opportunity.country_code||"Location not specified"}</p><small>Deadline: {deadline(opportunity.deadline)}</small></div>
        <button type="button" onClick={()=>setSelectedOpportunity(opportunity)}>View opportunity <ChevronRight size={14}/></button>
      </article>)}</div>}
    </section>}
    {tab==="Saved"&&<section className="rahgo-user-data-card"><h2>Saved opportunities</h2>{busy?<p>Loading…</p>:saved.length===0?<p>No saved opportunities yet. Browse published listings and save ones you may apply for.</p>:saved.map(item=><article className="rahgo-user-item" key={item.opportunity.id}><div><strong>{item.opportunity.title}</strong><small>{item.opportunity.kind} · {item.opportunity.country_code||"Country not specified"} · Deadline: {deadline(item.opportunity.deadline)}</small><Link href={"/opportunity/"+item.opportunity.slug}>View opportunity</Link></div><button onClick={()=>void removeSaved(item.opportunity.id)} disabled={busy}>Remove saved</button></article>)}</section>}
    {tab==="Applications"&&<section className="rahgo-user-data-card"><div className="rahgo-user-section-heading"><CalendarClock size={18}/><div><h2>Application tracker and reminders</h2><p>Track progress and schedule an in-app reminder for each application.</p></div></div>{busy?<p>Loading…</p>:applications.length===0?<p>You have no application records yet. Open a saved listing and add it to your tracker.</p>:applications.map(item=><article className="rahgo-user-item rahgo-application-item" key={item.id}><div><strong>{item.opportunity.title}</strong><small>{item.opportunity.kind} · Personal deadline: {deadline(item.personal_deadline)}</small><Link href={"/opportunity/"+item.opportunity.slug}>Open listing</Link>{item.notes&&<small>{item.notes}</small>}<div className="rahgo-reminder-list">{reminders.filter(reminder=>reminder.application_id===item.id).map(reminder=><div className="rahgo-reminder-row" key={reminder.id}><span><CalendarClock size={12}/>{new Date(reminder.remind_at).toLocaleString()} · {reminder.message}{reminder.sent_at?" · Sent":""}</span>{!reminder.sent_at&&<button type="button" onClick={()=>void deleteReminder(reminder)} disabled={busy}>Remove</button>}</div>)}</div><div className="rahgo-reminder-form"><label>Reminder time<input type="datetime-local" value={reminderInputs[item.id]?.at||""} onChange={e=>setReminderInput(item.id,"at",e.target.value)} disabled={busy}/></label><label>Reminder message<input value={reminderInputs[item.id]?.message||""} onChange={e=>setReminderInput(item.id,"message",e.target.value)} placeholder="e.g. Finish motivation letter" maxLength={240} disabled={busy}/></label><button type="button" onClick={()=>void createReminder(item.id)} disabled={busy}>Schedule reminder</button></div></div><label>Status<select value={item.status} onChange={e=>void changeStatus(item.id,e.target.value)} disabled={busy}>{statuses.map(v=><option key={v} value={v}>{statusLabel(v)}</option>)}</select></label></article>)}</section>}
    {(tab==="Profile"||tab==="Education"||tab==="Settings")&&<section className="rahgo-user-data-card"><div className="rahgo-user-section-heading"><UserRound size={18}/><div><h2>{tab==="Education"?"Education details":tab==="Settings"?"Account preferences":"Profile and discovery preferences"}</h2><p>Optional information helps personalize opportunity discovery. Incomplete profile fields never block access to opportunities.</p>{tab==="Education"&&<p className="rahgo-dashboard-note">This version stores one primary qualification in your profile. Multiple education-history records and transcript attachments still need a separate backend feature.</p>}</div></div><form className="rahgo-user-profile-form" onSubmit={saveProfile}>
      {tab!=="Education"&&<label>Full name<input value={name} onChange={e=>setName(e.target.value)} disabled/></label>}
      {tab!=="Education"&&<label>Email<input value={user.email} disabled/></label>}
      {tab!=="Education"&&<label>Country of residence<select value={country} onChange={e=>setCountry(e.target.value)}><option value="">Select country</option>{studyDestinations.map(c=><option key={c.code} value={c.code}>{c.name}</option>)}</select></label>}
      {tab!=="Education"&&<label>Preferred language<select value={language} onChange={e=>setLanguage(e.target.value)}>{launchLanguages.map(l=><option key={l.code} value={l.code}>{l.name}</option>)}</select></label>}
      <label>Education level<input value={education} onChange={e=>setEducation(e.target.value)} placeholder="e.g. Bachelor's"/></label>
      <label>Institution<input value={institution} onChange={e=>setInstitution(e.target.value)} placeholder="University or college"/></label>
      <label>Graduation year<input type="number" min="1950" max="2100" value={graduation} onChange={e=>setGraduation(e.target.value)}/></label>
      <label>Field of study<input value={field} onChange={e=>setField(e.target.value)} placeholder="e.g. Cybersecurity"/></label>
      {tab!=="Education"&&<label>Experience in years<input type="number" min="0" max="80" step="0.5" value={experience} onChange={e=>setExperience(e.target.value)}/></label>}
      {tab!=="Education"&&<label className="wide">Skills (comma separated)<textarea value={skills} onChange={e=>setSkills(e.target.value)} rows={3} placeholder="Python, networking, research"/></label>}
      {tab!=="Education"&&<><label className="wide">Preferred study/work countries</label><div className="rahgo-user-country-picks">{studyDestinations.map(c=><label key={c.code}><input type="checkbox" checked={preferredCountries.includes(c.code)} onChange={e=>setPreferredCountries(current=>e.target.checked?[...current,c.code]:current.filter(v=>v!==c.code))}/>{c.name}</label>)}</div></>}
      <button type="submit" disabled={busy}>{busy?<LoaderCircle size={15} className="rahgo-feed-spin"/>:tab==="Education"?"Save education details":"Save changes"}</button>
    </form></section>}

    {tab==="Documents"&&<section className="rahgo-user-data-card">
      <div className="rahgo-user-section-heading"><FileText size={18}/><div><h2>Private documents</h2><p>Only your signed-in account can access these files. Downloads stay locked until malware scanning reports clean.</p></div></div>
      <div className="rahgo-user-document-upload">
        <label>Document type<select value={documentType} onChange={e=>setDocumentType(e.target.value)} disabled={busy}><option value="cv">CV</option><option value="resume">Resume</option><option value="cover_letter">Cover letter</option><option value="motivation_letter">Motivation letter</option><option value="academic">Academic document</option><option value="certificate">Certificate</option><option value="other">Other</option></select></label>
        <label className="rahgo-user-document-file">Choose file<input type="file" accept=".pdf,.docx,.txt,.png,.jpg,.jpeg,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain,image/png,image/jpeg" onChange={uploadDocument} disabled={busy}/></label>
        <small>Allowed: PDF, DOCX, TXT, PNG, JPG · Maximum 20 MB</small>
      </div>
      {busy&&<p>Processing your request…</p>}
      {documents.length===0?<p>No documents uploaded.</p>:documents.map(document=><article className="rahgo-user-item" key={document.id}>
        <div><strong>{document.filename}</strong><small>{document.document_type.replaceAll("_"," ")} · {(document.size_bytes/1024/1024).toFixed(2)} MB · {document.upload_status}</small><span className={"rahgo-document-scan scan-"+document.scan_status}><ShieldCheck size={12}/>{document.scan_status.replaceAll("_"," ")}</span></div>
        <div className="rahgo-user-document-actions">{document.download_available?<button onClick={()=>void downloadDocument(document.id)} disabled={busy}><Download size={13}/> Download</button>:<span className="rahgo-document-wait">Scan: {document.scan_status}</span>}<button onClick={()=>void deleteDocument(document.id)} disabled={busy}><Trash2 size={13}/> Delete</button></div>
      </article>)}
    </section>}
    {tab==="Calendar"&&<section className="rahgo-user-data-card"><div className="rahgo-user-section-heading"><CalendarDays size={18}/><div><h2>Application calendar</h2><p>Your tracked application deadlines and reminders. Dates are taken from your saved application records.</p></div></div>{applications.length===0?<p>No application dates yet. Add an opportunity to your tracker to start planning.</p>:applications.map(item=><article className="rahgo-user-item" key={item.id}><div><strong>{item.opportunity.title}</strong><small>{item.opportunity.country_code||"Country not specified"} · Deadline: {deadline(item.personal_deadline||item.opportunity.deadline)}</small><Link href={"/opportunity/"+item.opportunity.slug}>View opportunity</Link></div><span>{statusLabel(item.status)}</span></article>)}</section>}
    {tab==="Notifications"&&<section className="rahgo-user-data-card"><div className="rahgo-user-section-heading"><BellRing size={18}/><div><h2>Notifications</h2><p>Account notices and opportunity updates.</p></div></div>{notifications.length===0?<p>You have no notifications.</p>:notifications.map(item=><article className={"rahgo-user-item "+(!item.read_at?"unread":"")} key={item.id}><div><strong>{item.title}</strong><small>{item.type.replaceAll("_"," ")} · {new Date(item.created_at).toLocaleString()}</small><p>{item.body}</p></div>{!item.read_at&&<button onClick={()=>void markNotificationRead(item.id)} disabled={busy}>Mark read</button>}</article>)}</section>}

    {tab==="Alerts"&&<section className="rahgo-user-data-card"><div className="rahgo-user-section-heading"><BellRing size={18}/><div><h2>Opportunity alerts</h2><p>Create alerts for keywords or opportunity topics.</p></div></div><form className="rahgo-user-alert-form" onSubmit={createAlert}><input value={alertQuery} onChange={e=>setAlertQuery(e.target.value)} placeholder="e.g. fully funded cybersecurity scholarships"/><select value={alertFrequency} onChange={e=>setAlertFrequency(e.target.value)}><option value="instant">Instant</option><option value="daily">Daily</option><option value="weekly">Weekly</option></select><button disabled={busy}>Create alert</button></form>{alerts.length===0?<p>No alerts have been created.</p>:alerts.map(alert=><article className="rahgo-user-item" key={alert.id}><div><strong>{String(alert.query_payload.q||"Custom alert")}</strong><small>{alert.frequency} · {alert.is_active?"Active":"Paused"}</small></div><button onClick={()=>void deleteAlert(alert.id)} disabled={busy}>Delete</button></article>)}</section>}
  </main>
  </div>;
}

"use client";

import { fetchWithNetworkDiagnostics } from "@/lib/rahgo-network";

import { useCallback, useEffect, useState, type FormEvent, type ChangeEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BellRing, Bookmark, CalendarClock, CheckCircle2, CircleAlert, FileText, LoaderCircle, LogOut, RefreshCw, Search, Settings2, UserRound, Download, Trash2, ShieldCheck } from "lucide-react";
import { studyDestinations, launchLanguages } from "@/config/platform-catalog";

type Me={id:string;full_name:string;email:string;country_code?:string|null;preferred_language:string};
type Overview={saved_opportunities:number;applications:number;reminders:number;active_alerts:number;upcoming_deadlines:number};
type Opportunity={id:string;title:string;slug:string;kind:string;country_code?:string|null;deadline?:string|null;official_url:string};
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
  const [tab,setTab]=useState<"Overview"|"Saved"|"Applications"|"Documents"|"Profile"|"Alerts"|"Notifications">("Overview");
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
      const [me,stats]=await Promise.all([request("/api/v1/auth/me"),request("/api/v1/dashboard/overview")]);
      setUser(me);setOverview(stats);setName(me.full_name);setCountry(me.country_code||"");setLanguage(me.preferred_language||"en");
    }catch(e){
      const message=e instanceof Error?e.message:"Could not load your account.";
      if(message.toLowerCase().includes("authentication")||message.includes("401"))router.replace("/login");
      else setError(message);
    }finally{setLoading(false);}
  },[request,router]);

  const loadTab=useCallback(async(selected:typeof tab)=>{
    setBusy(true);setError("");
    try{
      if(selected==="Saved"){const v=await request("/api/v1/users/me/saved");setSaved(v.items||[]);}
      if(selected==="Applications"){
        const [applicationRows,reminderRows]=await Promise.all([request("/api/v1/applications"),request("/api/v1/users/me/reminders")]);
        setApplications(applicationRows);setReminders(reminderRows.items||[]);
      }
      if(selected==="Profile"){
        const v=await request("/api/v1/users/me/profile");
        setProfile(v);
        if(v){
          setEducation(v.education_level||"");setInstitution(v.institution_name||"");setGraduation(v.graduation_year?String(v.graduation_year):"");
          setField(v.field_of_study||"");setExperience(v.experience_years===null||v.experience_years===undefined?"":String(v.experience_years));
          setSkills((v.skills||[]).join(", "));setPreferredCountries(v.preferred_countries||[]);
        }
      }
      if(selected==="Alerts"){const v=await request("/api/v1/users/me/alerts");setAlerts(v.items||[]);}
      if(selected==="Documents"){const v=await request("/api/v1/documents");setDocuments(v.items||[]);}
      if(selected==="Notifications"){const v=await request("/api/v1/notifications");setNotifications(v.items||[]);}
    }catch(e){setError(e instanceof Error?e.message:"Could not load dashboard data.");}
    finally{setBusy(false);}
  },[request]);

  useEffect(()=>{void load();},[load]);
  useEffect(()=>{if(user&&tab!=="Overview")void loadTab(tab);},[user,tab,loadTab]);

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

  return <main className="rahgo-user-dashboard">
    <header className="rahgo-user-dashboard-head"><div><span>YOUR RAHGO WORKSPACE</span><h1>Welcome, {user.full_name.split(" ")[0]}</h1><p>Manage opportunities, application progress and discovery preferences.</p></div><button onClick={logout}><LogOut size={14}/> Sign out</button></header>
    <nav className="rahgo-user-tabs">{(["Overview","Saved","Applications","Documents","Profile","Alerts","Notifications"] as const).map(item=><button key={item} className={tab===item?"active":""} onClick={()=>setTab(item)}>{item}</button>)}</nav>
    {error&&<div className="rahgo-user-alert error"><CircleAlert size={15}/>{error}</div>}
    {notice&&<div className="rahgo-user-alert success"><CheckCircle2 size={15}/>{notice}</div>}
    {tab==="Overview"&&overview&&<section className="rahgo-user-stats">
      {Object.entries({"Saved opportunities":overview.saved_opportunities,"Applications":overview.applications,"Upcoming deadlines":overview.upcoming_deadlines,"Open reminders":overview.reminders,"Active alerts":overview.active_alerts}).map(([label,value])=><article key={label}><span>{label}</span><strong>{value}</strong></article>)}
      <div className="rahgo-user-quick-links"><Link href="/explore"><Search size={15}/> Explore opportunities</Link><button onClick={()=>setTab("Profile")}><Settings2 size={15}/> Complete your profile</button><button onClick={()=>setTab("Applications")}><CalendarClock size={15}/> Update application tracker</button></div>
    </section>}
    {tab==="Saved"&&<section className="rahgo-user-data-card"><h2>Saved opportunities</h2>{busy?<p>Loading…</p>:saved.length===0?<p>No saved opportunities yet. Browse published listings and save ones you may apply for.</p>:saved.map(item=><article className="rahgo-user-item" key={item.opportunity.id}><div><strong>{item.opportunity.title}</strong><small>{item.opportunity.kind} · {item.opportunity.country_code||"Country not specified"} · Deadline: {deadline(item.opportunity.deadline)}</small><Link href={"/opportunity/"+item.opportunity.slug}>View opportunity</Link></div><button onClick={()=>void removeSaved(item.opportunity.id)} disabled={busy}>Remove saved</button></article>)}</section>}
    {tab==="Applications"&&<section className="rahgo-user-data-card"><div className="rahgo-user-section-heading"><CalendarClock size={18}/><div><h2>Application tracker and reminders</h2><p>Track progress and schedule an in-app reminder for each application.</p></div></div>{busy?<p>Loading…</p>:applications.length===0?<p>You have no application records yet. Open a saved listing and add it to your tracker.</p>:applications.map(item=><article className="rahgo-user-item rahgo-application-item" key={item.id}><div><strong>{item.opportunity.title}</strong><small>{item.opportunity.kind} · Personal deadline: {deadline(item.personal_deadline)}</small><Link href={"/opportunity/"+item.opportunity.slug}>Open listing</Link>{item.notes&&<small>{item.notes}</small>}<div className="rahgo-reminder-list">{reminders.filter(reminder=>reminder.application_id===item.id).map(reminder=><div className="rahgo-reminder-row" key={reminder.id}><span><CalendarClock size={12}/>{new Date(reminder.remind_at).toLocaleString()} · {reminder.message}{reminder.sent_at?" · Sent":""}</span>{!reminder.sent_at&&<button type="button" onClick={()=>void deleteReminder(reminder)} disabled={busy}>Remove</button>}</div>)}</div><div className="rahgo-reminder-form"><label>Reminder time<input type="datetime-local" value={reminderInputs[item.id]?.at||""} onChange={e=>setReminderInput(item.id,"at",e.target.value)} disabled={busy}/></label><label>Reminder message<input value={reminderInputs[item.id]?.message||""} onChange={e=>setReminderInput(item.id,"message",e.target.value)} placeholder="e.g. Finish motivation letter" maxLength={240} disabled={busy}/></label><button type="button" onClick={()=>void createReminder(item.id)} disabled={busy}>Schedule reminder</button></div></div><label>Status<select value={item.status} onChange={e=>void changeStatus(item.id,e.target.value)} disabled={busy}>{statuses.map(v=><option key={v} value={v}>{statusLabel(v)}</option>)}</select></label></article>)}</section>}
    {tab==="Profile"&&<section className="rahgo-user-data-card"><div className="rahgo-user-section-heading"><UserRound size={18}/><div><h2>Profile and discovery preferences</h2><p>Optional information helps personalize opportunity discovery.</p></div></div><form className="rahgo-user-profile-form" onSubmit={saveProfile}>
      <label>Full name<input value={name} onChange={e=>setName(e.target.value)} disabled/></label>
      <label>Email<input value={user.email} disabled/></label>
      <label>Country of residence<select value={country} onChange={e=>setCountry(e.target.value)}><option value="">Select country</option>{studyDestinations.map(c=><option key={c.code} value={c.code}>{c.name}</option>)}</select></label>
      <label>Preferred language<select value={language} onChange={e=>setLanguage(e.target.value)}>{launchLanguages.map(l=><option key={l.code} value={l.code}>{l.name}</option>)}</select></label>
      <label>Education level<input value={education} onChange={e=>setEducation(e.target.value)} placeholder="e.g. Bachelor's"/></label>
      <label>Institution<input value={institution} onChange={e=>setInstitution(e.target.value)} placeholder="University or college"/></label>
      <label>Graduation year<input type="number" min="1950" max="2100" value={graduation} onChange={e=>setGraduation(e.target.value)}/></label>
      <label>Field of study<input value={field} onChange={e=>setField(e.target.value)} placeholder="e.g. Cybersecurity"/></label>
      <label>Experience in years<input type="number" min="0" max="80" step="0.5" value={experience} onChange={e=>setExperience(e.target.value)}/></label>
      <label className="wide">Skills (comma separated)<textarea value={skills} onChange={e=>setSkills(e.target.value)} rows={3} placeholder="Python, networking, research"/></label>
      <label className="wide">Preferred study/work countries</label>
      <div className="rahgo-user-country-picks">{studyDestinations.map(c=><label key={c.code}><input type="checkbox" checked={preferredCountries.includes(c.code)} onChange={e=>setPreferredCountries(current=>e.target.checked?[...current,c.code]:current.filter(v=>v!==c.code))}/>{c.name}</label>)}</div>
      <button type="submit" disabled={busy}>{busy?<LoaderCircle size={15} className="rahgo-feed-spin"/>:"Save profile"}</button>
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
    {tab==="Notifications"&&<section className="rahgo-user-data-card"><div className="rahgo-user-section-heading"><BellRing size={18}/><div><h2>Notifications</h2><p>Account notices and opportunity updates.</p></div></div>{notifications.length===0?<p>You have no notifications.</p>:notifications.map(item=><article className={"rahgo-user-item "+(!item.read_at?"unread":"")} key={item.id}><div><strong>{item.title}</strong><small>{item.type.replaceAll("_"," ")} · {new Date(item.created_at).toLocaleString()}</small><p>{item.body}</p></div>{!item.read_at&&<button onClick={()=>void markNotificationRead(item.id)} disabled={busy}>Mark read</button>}</article>)}</section>}

    {tab==="Alerts"&&<section className="rahgo-user-data-card"><div className="rahgo-user-section-heading"><BellRing size={18}/><div><h2>Opportunity alerts</h2><p>Create alerts for keywords or opportunity topics.</p></div></div><form className="rahgo-user-alert-form" onSubmit={createAlert}><input value={alertQuery} onChange={e=>setAlertQuery(e.target.value)} placeholder="e.g. fully funded cybersecurity scholarships"/><select value={alertFrequency} onChange={e=>setAlertFrequency(e.target.value)}><option value="instant">Instant</option><option value="daily">Daily</option><option value="weekly">Weekly</option></select><button disabled={busy}>Create alert</button></form>{alerts.length===0?<p>No alerts have been created.</p>:alerts.map(alert=><article className="rahgo-user-item" key={alert.id}><div><strong>{String(alert.query_payload.q||"Custom alert")}</strong><small>{alert.frequency} · {alert.is_active?"Active":"Paused"}</small></div><button onClick={()=>void deleteAlert(alert.id)} disabled={busy}>Delete</button></article>)}</section>}
  </main>;
}

"use client";

import { fetchWithNetworkDiagnostics } from "@/lib/rahgo-network";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Activity, ArrowLeft, BadgeCheck, Building2, CircleAlert, ClipboardList, CreditCard, FileCheck2, LogOut, RefreshCw, ShieldCheck, Users, Wallet, Search, KeyRound, CheckCircle2, XCircle, ExternalLink, LoaderCircle } from "lucide-react";
import { AdminPlatformTools } from "@/components/admin-platform-tools";

type AdminProfile={id:string;name:string;email:string;mfa_enabled:boolean;roles:string[]};
type Overview={users_total:number;users_active:number;users_pending_email:number;opportunities_total:number;opportunities_pending:number;opportunities_published:number;opportunities_expired:number;sources_total:number;sources_pending:number;organizations_total:number;organizations_pending:number};
type Row={id:string;title?:string;name?:string;slug?:string;kind?:string;publication_status?:string;verification_status?:string;approval_status?:string;permission_status?:string;official_domain?:string;canonical_url?:string;url?:string;domain?:string;country_code?:string|null;website_url?:string|null;ip_address?:string|null;action?:string;actor_type?:string;resource_type?:string;email?:string;full_name?:string;account_status?:string;email_verified?:boolean;verification_status_org?:string;created_at?:string;source_name?:string;summary?:string|null;status?:string;published_at_raw?:string|null;review_reason?:string|null;duplicate_of_opportunity_id?:string|null;provider?:string;amount?:string;currency?:string;paid_at?:string|null};
type Review={opportunity:{id:string;title:string;kind:string;description?:string;official_url:string;original_source_url:string;deadline?:string;publication_status:string;verification_status:string;quality_flags:string[]};source?:{id:string;name:string;canonical_url:string;approval_status:string;permission_status:string;domain:string}|null;evidence:{id:string;field_name:string;checked_value?:string;evidence_url:string;result:string;review_notes?:string}[];reviews:unknown[]};

const tabs=["Overview","Opportunity queue","Published","Discovery candidates","Sources","Organizations","Users","Payments","Audit logs","Platform","Account security"] as const;
type Tab=(typeof tabs)[number];

export function AdminWorkspace(){
  const router=useRouter();
  const apiBase=(process.env.NEXT_PUBLIC_RAHGO_API_URL||"").replace(/\/$/,"");
  const [profile,setProfile]=useState<AdminProfile|null>(null);
  const [overview,setOverview]=useState<Overview|null>(null);
  const [tab,setTab]=useState<Tab>("Overview");
  const [rows,setRows]=useState<Row[]>([]);
  const [review,setReview]=useState<Review|null>(null);
  const [editMode,setEditMode]=useState(false);
  const [editTitle,setEditTitle]=useState("");
  const [editDescription,setEditDescription]=useState("");
  const [editDeadline,setEditDeadline]=useState("");
  const [activeId,setActiveId]=useState("");
  const [activeCandidateId,setActiveCandidateId]=useState("");
  const [candidateKind,setCandidateKind]=useState("scholarship");
  const [candidateCountry,setCandidateCountry]=useState("PK");
  const [candidateNotes,setCandidateNotes]=useState("");
  const [loading,setLoading]=useState(true);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [notice,setNotice]=useState("");
  const [evidenceField,setEvidenceField]=useState("title");
  const [evidenceUrl,setEvidenceUrl]=useState("");
  const [evidenceValue,setEvidenceValue]=useState("");
  const [evidenceNote,setEvidenceNote]=useState("");
  const [sourceEvidence,setSourceEvidence]=useState("");
  const [sourceNote,setSourceNote]=useState("");
  const [robotsReviewed,setRobotsReviewed]=useState(false);
  const [totpCode,setTotpCode]=useState("");
  const [mfaSecret,setMfaSecret]=useState("");
  const [showMfa,setShowMfa]=useState(false);
  const [currentPassword,setCurrentPassword]=useState("");
  const [newPassword,setNewPassword]=useState("");
  const [confirmPassword,setConfirmPassword]=useState("");

  const request=useCallback(async(path:string,options:RequestInit={})=>{
    if(!apiBase)throw new Error("RAHGO API is not connected.");
    const response=await fetchWithNetworkDiagnostics(apiBase+path,{...options,credentials:"include",headers:{"Accept":"application/json",...(options.body?{"Content-Type":"application/json"}:{}),...(options.headers||{})}});
    const data=await response.json().catch(()=>({}));
    if(!response.ok)throw new Error(typeof data.detail==="string"?data.detail:"Admin request failed with HTTP "+response.status+".");
    return data;
  },[apiBase]);

  const refresh=useCallback(async()=>{
    setLoading(true);setError("");
    try{
      // Establish the administrator session independently from dashboard data.
      // Read-only overview may be MFA-gated; that must not hide the whole console
      // or prevent the administrator from reaching the MFA enrollment controls.
      const me=await request("/api/v1/admin/auth/me");
      setProfile(me);
      try{
        const stats=await request("/api/v1/admin/overview");
        setOverview(stats);
      }catch(overviewError){
        setOverview(null);
        const message=overviewError instanceof Error?overviewError.message:"Dashboard overview is temporarily unavailable.";
        setError(message);
      }
    }catch(e){
      const message=e instanceof Error?e.message:"Could not verify the administrator session.";
      setProfile(null);
      if(message.toLowerCase().includes("authentication")||message.toLowerCase().includes("session")||message.includes("401"))router.replace("/admin/login");
      else setError(message);
    }finally{setLoading(false);}
  },[request,router]);

  const loadRows=useCallback(async(selected:Tab)=>{
    setBusy(true);setError("");setRows([]);setReview(null);
    try{
      const paths:Record<Tab,string>={"Account security":"/api/v1/admin/auth/me","Overview":"/api/v1/admin/overview","Opportunity queue":"/api/v1/admin/opportunities?status=pending_review","Published":"/api/v1/admin/opportunities?status=published","Discovery candidates":"/api/v1/admin/discoveries?status=pending_review","Sources":"/api/v1/admin/sources?status=pending_review","Organizations":"/api/v1/admin/organizations?status=pending","Users":"/api/v1/admin/users","Payments":"/api/v1/admin/billing/payments","Audit logs":"/api/v1/admin/audit-logs","Platform":"/api/v1/admin/pages"};
      const data=await request(paths[selected]);
      setRows(data.items||[]);
    }catch(e){setError(e instanceof Error?e.message:"Could not load records.");}
    finally{setBusy(false);}
  },[request]);

  useEffect(()=>{if(apiBase)void refresh();else setLoading(false);},[apiBase,refresh]);
  useEffect(()=>{if(profile&&tab!=="Overview"&&tab!=="Account security")void loadRows(tab);},[profile,tab,loadRows]);

  const openReview=async(id:string)=>{
    setActiveId(id);setReview(null);setError("");
    try{const result=await request("/api/v1/admin/opportunities/"+id+"/review");setReview(result);setEditTitle(result.opportunity.title||"");setEditDescription(result.opportunity.description||"");setEditDeadline(result.opportunity.deadline?new Date(result.opportunity.deadline).toISOString().slice(0,16):"");setEditMode(false);}
    catch(e){setError(e instanceof Error?e.message:"Review detail failed.");}
  };


  const saveOpportunityEdit=async()=>{
    if(!activeId||!editTitle.trim()){setError("Opportunity title is required.");return;}
    setBusy(true);setError("");setNotice("");
    try{
      const payload:Record<string,unknown>={title:editTitle.trim(),description:editDescription||null};
      if(editDeadline)payload.deadline=new Date(editDeadline).toISOString();
      else payload.deadline=null;
      await request("/api/v1/admin/opportunities/"+activeId,{method:"PATCH",body:JSON.stringify(payload)});
      setNotice("Opportunity updated and returned to review. Its previous verification has been invalidated; record fresh evidence before republishing.");
      setEditMode(false);setReview(null);setActiveId("");await loadRows(tab);await refresh();
    }catch(e){setError(e instanceof Error?e.message:"Could not update opportunity.");}
    finally{setBusy(false);}
  };

  const archiveOpportunity=async()=>{
    if(!activeId)return;
    if(!window.confirm("Archive this opportunity? It will be removed from the public catalogue and search index."))return;
    setBusy(true);setError("");setNotice("");
    try{
      await request("/api/v1/admin/opportunities/"+activeId+"/archive",{method:"POST"});
      setNotice("Opportunity archived and search-index removal queued.");
      setReview(null);setActiveId("");await loadRows(tab);await refresh();
    }catch(e){setError(e instanceof Error?e.message:"Could not archive opportunity.");}
    finally{setBusy(false);}
  };

  const submitEvidence=async()=>{
    if(!activeId||!evidenceUrl||!evidenceValue||!evidenceNote){setError("Complete the evidence URL, checked value and review note.");return;}
    setBusy(true);setError("");setNotice("");
    try{
      await request("/api/v1/admin/opportunities/"+activeId+"/evidence/"+encodeURIComponent(evidenceField),{
        method:"POST",body:JSON.stringify({evidence_url:evidenceUrl,checked_value:evidenceValue,result:"confirmed",review_notes:evidenceNote})
      });
      setNotice("Evidence recorded. Review the required fields before publishing.");
      await openReview(activeId);
      setEvidenceUrl("");setEvidenceValue("");setEvidenceNote("");
    }catch(e){setError(e instanceof Error?e.message:"Could not save evidence.");}
    finally{setBusy(false);}
  };

  const publish=async()=>{
    if(!activeId)return;
    if(!window.confirm("Publish this opportunity? It will become visible to public visitors."))return;
    setBusy(true);setError("");setNotice("");
    try{
      await request("/api/v1/admin/opportunities/"+activeId+"/publish",{method:"POST"});
      setNotice("Opportunity published.");
      setReview(null);setActiveId("");await loadRows("Opportunity queue");await refresh();
    }catch(e){setError(e instanceof Error?e.message:"Publish action failed.");}
    finally{setBusy(false);}
  };

  const reject=async()=>{
    if(!activeId)return;
    const reason=window.prompt("Enter a reason for rejecting this opportunity:");
    if(!reason)return;
    setBusy(true);setError("");
    try{
      await request("/api/v1/admin/opportunities/"+activeId+"/reject",{method:"POST",body:JSON.stringify({reason})});
      setNotice("Opportunity rejected.");setReview(null);setActiveId("");await loadRows("Opportunity queue");await refresh();
    }catch(e){setError(e instanceof Error?e.message:"Reject action failed.");}
    finally{setBusy(false);}
  };

  const approveSource=async(id:string)=>{
    if(!sourceEvidence||sourceNote.length<10){setError("Enter the official permission/terms evidence URL and review notes first.");return;}
    setBusy(true);setError("");
    try{
      await request("/api/v1/admin/sources/"+id+"/approve",{method:"POST",body:JSON.stringify({permission_evidence_url:sourceEvidence,review_notes:sourceNote,robots_reviewed:robotsReviewed})});
      setNotice("Source approved. It can now be enabled for the permitted collection method.");
      setSourceEvidence("");setSourceNote("");setRobotsReviewed(false);await loadRows("Sources");await refresh();
    }catch(e){setError(e instanceof Error?e.message:"Source approval failed.");}
    finally{setBusy(false);}
  };

  const setUserStatus=async(id:string,status:"active"|"suspended")=>{
    const reason=window.prompt("Reason for this account status change:");
    if(!reason)return;
    setBusy(true);setError("");
    try{await request("/api/v1/admin/users/"+id+"/status",{method:"PATCH",body:JSON.stringify({status,reason})});setNotice("User account updated.");await loadRows("Users");await refresh();}
    catch(e){setError(e instanceof Error?e.message:"User update failed.");}
    finally{setBusy(false);}
  };

  const reviewOrg=async(id:string,status:"verified"|"rejected")=>{
    const notes=window.prompt("Enter verification notes:");
    if(!notes)return;
    setBusy(true);setError("");
    try{await request("/api/v1/admin/organizations/"+id+"/review",{method:"POST",body:JSON.stringify({status,notes})});setNotice("Organization review saved.");await loadRows("Organizations");await refresh();}
    catch(e){setError(e instanceof Error?e.message:"Organization review failed.");}
    finally{setBusy(false);}
  };


  const createDraftFromCandidate=async()=>{
    if(!activeCandidateId||candidateNotes.trim().length<5){setError("Choose a candidate and add reviewer notes.");return;}
    setBusy(true);setError("");setNotice("");
    try{
      const result=await request("/api/v1/admin/discoveries/"+activeCandidateId+"/create-draft",{
        method:"POST",
        body:JSON.stringify({kind:candidateKind,country_code:candidateCountry||null,reviewer_notes:candidateNotes})
      });
      setNotice("Private draft created. Complete field evidence checks before publication.");
      setActiveCandidateId("");setCandidateNotes("");
      await loadRows("Discovery candidates");await refresh();
    }catch(e){setError(e instanceof Error?e.message:"Could not create opportunity draft.");}
    finally{setBusy(false);}
  };

  const rejectCandidate=async()=>{
    if(!activeCandidateId)return;
    const reason=window.prompt("Enter a reason for rejecting this discovery candidate:");
    if(!reason)return;
    setBusy(true);setError("");setNotice("");
    try{
      await request("/api/v1/admin/discoveries/"+activeCandidateId+"/reject",{method:"POST",body:JSON.stringify({reason})});
      setNotice("Discovery candidate rejected.");
      setActiveCandidateId("");
      await loadRows("Discovery candidates");
    }catch(e){setError(e instanceof Error?e.message:"Could not reject candidate.");}
    finally{setBusy(false);}
  };

  const startMfa=async()=>{
    setBusy(true);setError("");
    try{const result=await request("/api/v1/admin/auth/mfa/enroll",{method:"POST"});setMfaSecret(result.secret);setShowMfa(true);}
    catch(e){setError(e instanceof Error?e.message:"Could not start MFA enrollment.");}
    finally{setBusy(false);}
  };
  const confirmMfa=async()=>{
    setBusy(true);setError("");
    try{await request("/api/v1/admin/auth/mfa/confirm",{method:"POST",body:JSON.stringify({code:totpCode})});setNotice("Administrator MFA enabled.");setShowMfa(false);setMfaSecret("");setTotpCode("");await refresh();}
    catch(e){setError(e instanceof Error?e.message:"MFA verification failed.");}
    finally{setBusy(false);}
  };
  const changePassword=async()=>{
    if(!currentPassword||newPassword.length<12||newPassword!==confirmPassword){setError("Enter your current password and a matching new password of at least 12 characters.");return;}
    setBusy(true);setError("");setNotice("");
    try{
      await request("/api/v1/admin/auth/change-password",{method:"POST",body:JSON.stringify({current_password:currentPassword,new_password:newPassword,password_confirmation:confirmPassword})});
      setCurrentPassword("");setNewPassword("");setConfirmPassword("");
      setNotice("Password changed. All administrator sessions have been signed out. Please sign in again.");
      window.setTimeout(()=>router.replace("/admin/login"),1200);
    }catch(e){setError(e instanceof Error?e.message:"Could not change administrator password.");}
    finally{setBusy(false);}
  };
  const logout=async()=>{
    try{await request("/api/v1/admin/auth/logout",{method:"POST"});}catch{}
    router.replace("/admin/login");
  };

  if(!apiBase)return <div className="rahgo-admin-panel-state"><CircleAlert size={20}/><strong>Administrator API not configured</strong><p>The admin interface is available in code, but the FastAPI service URL is not connected to this website.</p></div>;
  if(loading)return <div className="rahgo-admin-panel-state"><RefreshCw size={18} className="rahgo-feed-spin"/> Checking administrator session…</div>;
  if(!profile)return <div className="rahgo-admin-panel-state"><CircleAlert size={18}/><strong>Admin session could not be verified</strong><p>{error||"Sign in again to continue."}</p><a href="/admin/login">Administrator login</a></div>;

  return <div className="rahgo-admin-app">
    <aside className="rahgo-admin-sidebar">
      <a className="rahgo-admin-brand" href="/" aria-label="RAHGO home"><span className="rahgo-admin-brand-mark" aria-hidden="true"><svg viewBox="0 0 64 64" role="img"><defs><linearGradient id="rahgo-admin-orbit" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#20d6d0" /><stop offset="1" stopColor="#1764e8" /></linearGradient></defs><path d="M9 39c3-13 17-22 31-20 7 1 12 5 15 10-8-4-17-4-25 0-8 4-13 11-14 20-5-2-8-5-7-10Z" fill="url(#rahgo-admin-orbit)" /><path d="M13 45c8 8 22 9 33 1 5-4 8-9 9-15 3 13-5 26-18 30-12 4-25-2-30-12Z" fill="#0d55bd" /><path d="M8 17 31 7l25 9-24 11L8 17Z" fill="#102b63" /><path d="m19 22 13 6 14-6-2 9c-8 6-17 6-24 0l-1-9Z" fill="#fff" /><path d="M53 17v11" stroke="#102b63" strokeWidth="2.5" strokeLinecap="round" /><circle cx="53" cy="30" r="2.5" fill="#18b9d1" /></svg></span><div><strong>RAHGO</strong><small>ADMIN CONSOLE</small></div></a>
      <div className="rahgo-admin-sidebar-label">WORKSPACE</div>
      {tabs.map((item,index)=><button key={item} className={tab===item?"active":""} onClick={()=>{setTab(item);setReview(null);}}><span>{[<Activity size={16}/>,<ClipboardList size={16}/>,<BadgeCheck size={16}/>,<Search size={16}/>,<FileCheck2 size={16}/>,<Building2 size={16}/>,<Users size={16}/>,<CreditCard size={16}/>,<ShieldCheck size={16}/>,<Wallet size={16}/>,<KeyRound size={16}/>][index]}</span>{item}</button>)}
      <div className="rahgo-admin-sidebar-bottom"><small>{profile.name}</small><small>{profile.roles.join(", ")||"Admin"}</small><button onClick={logout}><LogOut size={14}/> Sign out</button></div>
    </aside>
    <main className="rahgo-admin-main">
      <header className="rahgo-admin-topbar"><div><span>RAHGO / ADMIN</span><h1>{tab}</h1></div><div className="rahgo-admin-top-actions"><span className={"rahgo-admin-mfa "+(profile.mfa_enabled?"on":"")}>{profile.mfa_enabled?"MFA enabled":"MFA required"}</span><button onClick={()=>void refresh()}><RefreshCw size={14}/> Refresh</button></div></header>
      {!profile.mfa_enabled&&<div className="rahgo-admin-mfa-banner"><ShieldCheck size={18}/><div><strong>Secure your administrator account</strong><p>Enable an authenticator app before performing sensitive administration tasks.</p></div><button onClick={startMfa} disabled={busy}>Set up MFA</button></div>}
      {showMfa&&<div className="rahgo-admin-mfa-setup"><strong>Add this key to your authenticator app</strong><code>{mfaSecret}</code><label>6-digit authenticator code<input value={totpCode} maxLength={8} onChange={e=>setTotpCode(e.target.value.replace(/\D/g,""))}/></label><button onClick={confirmMfa} disabled={busy||totpCode.length<6}>Confirm and enable MFA</button></div>}
      {error&&<div className="rahgo-admin-alert error"><CircleAlert size={15}/>{error}</div>}
      {notice&&<div className="rahgo-admin-alert success"><CheckCircle2 size={15}/>{notice}</div>}
      {tab==="Overview"&&overview&&<div className="rahgo-admin-stats">
        {Object.entries({"Total users":overview.users_total,"Active users":overview.users_active,"Unverified email":overview.users_pending_email,"All opportunities":overview.opportunities_total,"Pending review":overview.opportunities_pending,"Published":overview.opportunities_published,"Expired":overview.opportunities_expired,"Source records":overview.sources_total,"Sources pending":overview.sources_pending,"Organizations":overview.organizations_total,"Organizations pending":overview.organizations_pending}).map(([label,value])=><article key={label}><span>{label}</span><strong>{value.toLocaleString()}</strong></article>)}
      </div>}
      {(tab==="Opportunity queue"||tab==="Published")&&<div className="rahgo-admin-queue-layout"><section className="rahgo-admin-card"><div className="rahgo-admin-card-head"><h2>{tab==="Published"?"Published opportunities":"Pending opportunities"}</h2><span>{rows.length} loaded</span></div>{busy?<p>Loading queue…</p>:rows.length===0?<p>{tab==="Published"?"No published opportunities currently.":"No pending opportunities currently."}</p>:rows.map(row=><button className={"rahgo-admin-queue-row "+(activeId===row.id?"selected":"")} key={row.id} onClick={()=>void openReview(row.id)}><span><strong>{row.title}</strong><small>{row.kind} · {row.slug}</small></span><span className="rahgo-admin-pending-label">{row.publication_status}</span></button>)}</section>
        <section className="rahgo-admin-card">{!review?<div className="rahgo-admin-empty-review"><FileCheck2 size={24}/><strong>Select an opportunity to review</strong><p>Review its source, evidence and quality flags.</p></div>:<>
          <div className="rahgo-admin-card-head"><h2>{review.opportunity.title}</h2><span>{review.opportunity.kind}</span></div>
          {tab==="Published"&&<div className="rahgo-admin-published-tools"><button onClick={()=>setEditMode(v=>!v)} disabled={busy}>Edit listing</button><button className="danger" onClick={archiveOpportunity} disabled={busy||!profile.mfa_enabled}>Archive</button></div>}
          {editMode&&<div className="rahgo-admin-evidence-form"><strong>Edit opportunity details</strong><label>Title<input value={editTitle} onChange={e=>setEditTitle(e.target.value)}/></label><label>Description<textarea rows={5} value={editDescription} onChange={e=>setEditDescription(e.target.value)}/></label><label>Deadline<input type="datetime-local" value={editDeadline} onChange={e=>setEditDeadline(e.target.value)}/></label><div className="rahgo-admin-review-actions"><button onClick={()=>setEditMode(false)} disabled={busy}>Cancel</button><button className="primary" onClick={saveOpportunityEdit} disabled={busy||!profile.mfa_enabled}>Save correction and send to review</button></div><small>Saving any correction clears the previous verification and returns the listing to pending review.</small></div>}
          <p>{review.opportunity.description||"No description submitted."}</p>
          <div className="rahgo-admin-source-links"><a href={review.opportunity.official_url} target="_blank" rel="noreferrer">Official page <ExternalLink size={12}/></a><a href={review.opportunity.original_source_url} target="_blank" rel="noreferrer">Original source <ExternalLink size={12}/></a></div>
          <h3>Evidence checks</h3>
          {review.evidence.map(item=><div className="rahgo-admin-evidence-row" key={item.id}><span><strong>{item.field_name}</strong><small>{item.checked_value}</small></span><span className={"evidence-"+item.result}>{item.result}</span><a href={item.evidence_url} target="_blank" rel="noreferrer"><ExternalLink size={12}/></a></div>)}
          <div className="rahgo-admin-evidence-form"><strong>Review a field</strong><div className="rahgo-admin-form-grid">
            <label>Field<select value={evidenceField} onChange={e=>setEvidenceField(e.target.value)}>{["title","provider","official_url","application_url","deadline","funding_type","country_code","degree_level","field_of_study","eligible_nationalities","application_fee_amount","application_fee_status","salary_amount","stipend_amount","compensation_status","tuition_fee_amount","tuition_status","visa_sponsorship","ielts_requirement","ielts_not_required","entrance_exam_required","english_taught","maximum_age","minimum_gpa","minimum_percentage","duration_text","benefits","required_documents"].map(field=><option key={field}>{field}</option>)}</select></label>
            <label>Evidence URL<input value={evidenceUrl} onChange={e=>setEvidenceUrl(e.target.value)} placeholder="https://official-provider..."/></label>
            <label>Value checked<input value={evidenceValue} onChange={e=>setEvidenceValue(e.target.value)} placeholder="Exact value confirmed"/></label>
            <label>Review note<input value={evidenceNote} onChange={e=>setEvidenceNote(e.target.value)} placeholder="Why this evidence confirms the field"/></label>
          </div><button onClick={submitEvidence} disabled={busy}>Record confirmed evidence</button></div>
          {tab==="Opportunity queue"&&<div className="rahgo-admin-review-actions"><button className="danger" onClick={reject} disabled={busy}><XCircle size={14}/> Reject</button><button className="primary" onClick={publish} disabled={busy||!profile.mfa_enabled}><BadgeCheck size={14}/> Approve and publish</button></div>}
        </>}</section></div>}

      {tab==="Discovery candidates"&&<div className="rahgo-admin-queue-layout">
        <section className="rahgo-admin-card">
          <div className="rahgo-admin-card-head"><h2>RSS discovery candidates</h2><span>{rows.length} pending review</span></div>
          {busy?<p>Loading discovery candidates…</p>:rows.length===0?<p>No candidates are awaiting review. The discovery worker only collects from approved RSS sources when its agent is started.</p>:rows.map(row=><button className={"rahgo-admin-queue-row "+(activeCandidateId===row.id?"selected":"")} key={row.id} onClick={()=>setActiveCandidateId(row.id)}>
            <span><strong>{row.title}</strong><small>{row.source_name||"Approved source"} · {row.published_at_raw||"Date not supplied"}</small></span>
            <span className="rahgo-admin-pending-label">{row.status||"pending_review"}</span>
          </button>)}
        </section>
        <section className="rahgo-admin-card">
          {!activeCandidateId?<div className="rahgo-admin-empty-review"><Search size={24}/><strong>Select a discovery candidate</strong><p>Review the source URL and summary before converting it into a private listing draft.</p></div>:(()=>{
            const candidate=rows.find(row=>row.id===activeCandidateId);
            if(!candidate)return <div className="rahgo-admin-empty-review"><Search size={24}/><strong>Candidate selection changed</strong><p>Refresh the queue and select a candidate again.</p></div>;
            return <>
              <div className="rahgo-admin-card-head"><h2>{candidate.title}</h2><span>Pending review</span></div>
              <p>{candidate.summary||"No summary supplied by the source feed."}</p>
              <div className="rahgo-admin-source-links"><a href={candidate.url||candidate.canonical_url} target="_blank" rel="noreferrer">Open official announcement <ExternalLink size={12}/></a></div>
              <p><strong>Source:</strong> {candidate.source_name||"Approved RSS source"}</p>
              <div className="rahgo-admin-evidence-form">
                <strong>Create a private opportunity draft</strong>
                <div className="rahgo-admin-form-grid">
                  <label>Category<select value={candidateKind} onChange={e=>setCandidateKind(e.target.value)}>{["scholarship","admission","job","internship","fellowship","grant","research","competition","conference","volunteering","course","exchange","other"].map(kind=><option key={kind} value={kind}>{kind}</option>)}</select></label>
                  <label>Country code (optional)<input maxLength={2} value={candidateCountry} onChange={e=>setCandidateCountry(e.target.value.toUpperCase())}/></label>
                  <label className="wide">Reviewer notes<input value={candidateNotes} onChange={e=>setCandidateNotes(e.target.value)} placeholder="Explain what you checked and what still needs evidence"/></label>
                </div>
                <div className="rahgo-admin-review-actions"><button className="danger" onClick={()=>void rejectCandidate()} disabled={busy||!profile.mfa_enabled}>Reject candidate</button><button className="primary" onClick={()=>void createDraftFromCandidate()} disabled={busy||!profile.mfa_enabled||candidateNotes.trim().length<5}>Create private draft</button></div>
                <small>Creating a draft does not verify all facts or publish the opportunity. Continue in the Opportunity queue to record separate field evidence.</small>
              </div>
            </>;
          })()}
        </section>
      </div>}

      {tab==="Sources"&&<section className="rahgo-admin-card"><div className="rahgo-admin-card-head"><h2>Source review queue</h2><span>{rows.length} pending</span></div>{rows.length===0?<p>No pending sources currently.</p>:rows.map(row=><article className="rahgo-admin-data-row" key={row.id}><div><strong>{row.name}</strong><small>{row.domain||row.id} · {row.approval_status}</small><a href={row.canonical_url} target="_blank" rel="noreferrer">Open source <ExternalLink size={12}/></a></div><div className="rahgo-admin-source-review-form"><input aria-label="Permission evidence URL" placeholder="Official terms / RSS policy URL" value={sourceEvidence} onChange={e=>setSourceEvidence(e.target.value)}/><input aria-label="Review notes" placeholder="Review notes (minimum 10 characters)" value={sourceNote} onChange={e=>setSourceNote(e.target.value)}/><label className="rahgo-admin-robot-confirm"><input type="checkbox" checked={robotsReviewed} onChange={e=>setRobotsReviewed(e.target.checked)}/> Robots / collection policy reviewed</label><button onClick={()=>void approveSource(row.id)} disabled={busy||!profile.mfa_enabled}>Approve source</button></div></article>)}</section>}
      {tab==="Organizations"&&<section className="rahgo-admin-card"><div className="rahgo-admin-card-head"><h2>Organization verification queue</h2><span>{rows.length} pending</span></div>{rows.length===0?<p>No pending organizations.</p>:rows.map(row=><article className="rahgo-admin-data-row" key={row.id}><div><strong>{row.name}</strong><small>{row.domain||row.official_domain} · {row.country_code||"Country not set"}</small>{row.website_url&&<a href={row.website_url} target="_blank" rel="noreferrer">Official website <ExternalLink size={12}/></a>}</div><div className="rahgo-admin-inline-actions"><button onClick={()=>void reviewOrg(row.id,"verified")} disabled={busy||!profile.mfa_enabled}>Verify</button><button className="danger" onClick={()=>void reviewOrg(row.id,"rejected")} disabled={busy||!profile.mfa_enabled}>Reject</button></div></article>)}</section>}
      {tab==="Users"&&<section className="rahgo-admin-card"><div className="rahgo-admin-card-head"><h2>User accounts</h2><span>{rows.length} loaded</span></div>{rows.map(row=><article className="rahgo-admin-data-row" key={row.id}><div><strong>{row.full_name}</strong><small>{row.email} · {row.account_status} · {row.email_verified?"Email verified":"Email not verified"}</small></div><div className="rahgo-admin-inline-actions"><button onClick={()=>void setUserStatus(row.id,"active")} disabled={busy||!profile.mfa_enabled}>Activate</button><button className="danger" onClick={()=>void setUserStatus(row.id,"suspended")} disabled={busy||!profile.mfa_enabled}>Suspend</button></div></article>)}</section>}
      {tab==="Account security"&&<section className="rahgo-admin-card">
        <div className="rahgo-admin-card-head"><h2>Password and account security</h2><span>{profile.email}</span></div>
        <p>Change your administrator password. Your current password is required. After a successful change, all active administrator sessions are revoked and you must sign in again.</p>
        <div className="rahgo-admin-evidence-form">
          <label>Current password<input type="password" value={currentPassword} onChange={e=>setCurrentPassword(e.target.value)} autoComplete="current-password" disabled={busy}/></label>
          <label>New password<input type="password" value={newPassword} onChange={e=>setNewPassword(e.target.value)} minLength={12} maxLength={128} autoComplete="new-password" disabled={busy}/></label>
          <label>Confirm new password<input type="password" value={confirmPassword} onChange={e=>setConfirmPassword(e.target.value)} minLength={12} maxLength={128} autoComplete="new-password" disabled={busy}/></label>
          <small>Minimum 12 characters with uppercase, lowercase and a number. Do not reuse an old password.</small>
          <button className="primary" onClick={()=>void changePassword()} disabled={busy||!currentPassword||newPassword.length<12||newPassword!==confirmPassword}>{busy?"Updating password…":"Change password"}</button>
        </div>
        <div className="rahgo-admin-evidence-form"><strong>Forgot your password?</strong><p>If you cannot remember your current password, sign out and use the recovery link on the administrator login page.</p><a href="/admin/forgot-password">Open administrator password recovery</a></div>
      </section>}
      {tab==="Payments"&&<section className="rahgo-admin-card">
        <div className="rahgo-admin-card-head"><h2>Payment transactions</h2><span>{rows.length} loaded</span></div>
        <p>Only transactions recorded by the backend are displayed. Checkout remains disabled until a payment provider and signed webhook credentials are configured.</p>
        {busy?<p>Loading payment transactions…</p>:rows.length===0?<p>No payment transactions have been recorded yet.</p>:rows.map(row=><article className="rahgo-admin-data-row" key={row.id}>
          <div><strong>{row.amount||"—"} {row.currency||""} · {row.status||"unknown"}</strong><small>{row.provider||"Payment provider unavailable"} · {row.paid_at?new Date(row.paid_at).toLocaleString():"Not marked as paid"} · Reference {row.id.slice(0,8)}</small></div>
        </article>)}
      </section>}
      {tab==="Platform"&&<AdminPlatformTools/>}
      {tab==="Audit logs"&&<section className="rahgo-admin-card"><div className="rahgo-admin-card-head"><h2>Recent audit activity</h2><span>{rows.length} events</span></div>{rows.map(row=><article className="rahgo-admin-data-row" key={row.id}><div><strong>{row.action}</strong><small>{row.actor_type} · {row.resource_type} · {row.created_at}</small></div><span>{row.ip_address||"IP unavailable"}</span></article>)}</section>}
    </main>
  </div>;
}

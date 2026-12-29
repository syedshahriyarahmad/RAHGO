"use client";

import { fetchWithNetworkDiagnostics } from "@/lib/rahgo-network";

import { useCallback, useEffect, useState, type FormEvent, type ChangeEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BellRing, Bookmark, CalendarClock, CheckCircle2, CircleAlert, FileText, LoaderCircle, LogOut, RefreshCw, Search, Settings2, UserRound, Download, Trash2, ShieldCheck, Home, Compass, LayoutDashboard, GraduationCap, BriefcaseBusiness, ChevronRight, Globe2, CreditCard, HelpCircle, Bell, Building2, BookOpen, CalendarDays, Sparkles, SlidersHorizontal, ArrowUpRight, Menu, type LucideIcon } from "lucide-react";
import { studyDestinations, launchLanguages } from "@/config/platform-catalog";
import { SupportContactPanel } from "@/components/support-contact";
import { BrandMark } from "@/components/brand-mark";
import { UniversityDirectoryFeed } from "@/components/opportunity-feed";

type Me={id:string;full_name:string;email:string;country_code?:string|null;preferred_language:string};
type DashboardNavItem={label:string;icon:LucideIcon;tab?: "Overview"|"Explore"|"Recommendations"|"Saved"|"Applications"|"Documents"|"Profile"|"Education"|"Universities"|"Alerts"|"Notifications"|"Calendar"|"Career Services"|"Billing"|"Help"|"Settings";href?:string};
type Overview={saved_opportunities:number;applications:number;reminders:number;active_alerts:number;upcoming_deadlines:number};
type Opportunity={id:string;title:string;slug:string;kind:string;provider_name?:string|null;country_code?:string|null;deadline?:string|null;description?:string|null;eligibility_summary?:string|null;required_documents?:string[]|null;official_url:string;application_url?:string|null;original_source_url?:string|null;last_checked_at?:string|null;last_verified_at?:string|null;verification_status?:string};
type Saved={saved_at:string;opportunity:Opportunity};
type Application={id:string;opportunity_id:string;status:string;status_source?:"student_reported";personal_deadline?:string|null;applied_at?:string|null;notes?:string|null;opportunity:Opportunity};
type ApplicationStatusEvent={from_status:string|null;to_status:string;changed_at:string};
type Alert={id:string;query_payload:Record<string,unknown>;frequency:string;is_active:boolean;created_at:string};
type Document={id:string;application_id?:string|null;education_record_id?:string|null;filename:string;mime_type:string;size_bytes:number;document_type:string;upload_status:string;scan_status:string;uploaded_at:string;scanned_at?:string|null;download_available:boolean};
type Notification={id:string;type:string;title:string;body:string;read_at?:string|null;created_at:string};
type Reminder={id:string;application_id:string;remind_at:string;message:string;sent_at?:string|null};
type FeatureReadiness={document_storage_configured?:boolean;document_scanning_configured?:boolean;redis_broker_configured?:boolean;background_worker_connected?:boolean;background_scheduler_connected?:boolean;document_uploads_enabled?:boolean;openai_assistant_enabled?:boolean;public_ai_assistant_enabled?:boolean};
type Profile={user_id:string;nationality_code?:string|null;education_level?:string|null;institution_name?:string|null;graduation_year?:number|null;field_of_study?:string|null;experience_years?:number|null;skills?:string[];languages?:string[];preferred_countries?:string[];discovery_preferences?:Record<string,unknown>};
type EducationDocument={id:string;filename:string;document_type:string;upload_status:string;scan_status:string;download_available:boolean};
type ExperienceRecord={id:string;role:string;organization:string;type:string;location:string;start_month:string;start_year:string;end_month:string;end_year:string;currently_working:boolean;description:string};
type EducationRecord={id:string;education_level:string;degree_title:string;field_of_study?:string|null;specialization?:string|null;subjects?:string[];institution_name:string;country_code?:string|null;city?:string|null;institution_type?:string|null;study_mode:string;start_month?:number|null;start_year?:number|null;end_month?:number|null;end_year?:number|null;currently_studying:boolean;result_status:string;grade_value?:string|null;grading_scale?:string|null;percentage?:number|null;class_division?:string|null;verification_status:string;notes?:string|null;is_public:boolean;is_highest:boolean;documents:EducationDocument[]};
const educationLevels=[["primary","Primary"],["middle","Middle"],["secondary","Secondary (Matric / O-Level / SSC)"],["higher_secondary","Higher Secondary (FSc / FA / ICS / A-Level / HSSC)"],["diploma","Diploma"],["certificate","Certificate"],["associate_degree","Associate Degree"],["bachelors","Bachelor's"],["masters","Master's"],["mphil","MPhil"],["doctoral","Doctoral (PhD / DPhil)"],["postdoctoral","Postdoctoral"],["other","Other recognized qualification"]] as const;
const monthOptions=[["1","January"],["2","February"],["3","March"],["4","April"],["5","May"],["6","June"],["7","July"],["8","August"],["9","September"],["10","October"],["11","November"],["12","December"]] as const;


const statuses=["interested","planning_to_apply","preparing_documents","ready_to_apply","applied","under_review","interview","accepted","rejected","withdrawn"];
const statusLabel=(value:string)=>value.replaceAll("_"," ").replace(/\b\w/g,letter=>letter.toUpperCase());

export function UserDashboard({initialTab="Overview"}:{initialTab?:"Overview"|"Profile"|"Universities"}){
  const router=useRouter();
  const api=(process.env.NEXT_PUBLIC_RAHGO_API_URL||"").replace(/\/$/,"");
  const [user,setUser]=useState<Me|null>(null);
  const [overview,setOverview]=useState<Overview|null>(null);
  const [featureReadiness,setFeatureReadiness]=useState<FeatureReadiness|null>(null);
  const documentUploadsEnabled=featureReadiness?.document_uploads_enabled===true;
  const reminderDeliveryReady=featureReadiness?.redis_broker_configured===true&&featureReadiness?.background_worker_connected===true&&featureReadiness?.background_scheduler_connected===true;
  const [tab,setTab]=useState<"Overview"|"Explore"|"Recommendations"|"Saved"|"Applications"|"Documents"|"Profile"|"Education"|"Universities"|"Alerts"|"Notifications"|"Calendar"|"Career Services"|"Billing"|"Help"|"Settings">(initialTab);
  const [exploreResults,setExploreResults]=useState<Opportunity[]>([]);
  const [recommendedResults,setRecommendedResults]=useState<Opportunity[]>([]);
  const [sitePreferences,setSitePreferences]=useState({emailUpdates:true,deadlineReminders:true,weeklyDigest:false,reduceMotion:false});
  const [exploreTotal,setExploreTotal]=useState(0);
  const [exploreQuery,setExploreQuery]=useState("");
  const [exploreKind,setExploreKind]=useState("all");
  const [activeExploreQuery,setActiveExploreQuery]=useState("");
  const [activeExploreKind,setActiveExploreKind]=useState("all");
  const [selectedOpportunity,setSelectedOpportunity]=useState<Opportunity|null>(null);
  const [explorePage,setExplorePage]=useState(1);
  const [exploreSort,setExploreSort]=useState<"deadline_soon"|"deadline_late"|"title">("deadline_soon");
  const [applicationEdits,setApplicationEdits]=useState<Record<string,{deadline:string;notes:string}>>({});
  const [applicationHistory,setApplicationHistory]=useState<Record<string,ApplicationStatusEvent[]>>({});
  const [saved,setSaved]=useState<Saved[]>([]);
  const [applications,setApplications]=useState<Application[]>([]);
  const [alerts,setAlerts]=useState<Alert[]>([]);
  const [documents,setDocuments]=useState<Document[]>([]);
  const [notifications,setNotifications]=useState<Notification[]>([]);
  const [reminders,setReminders]=useState<Reminder[]>([]);
  const [reminderInputs,setReminderInputs]=useState<Record<string,{at:string;message:string}>>({});
  const [documentType,setDocumentType]=useState("cv");
  const [profile,setProfile]=useState<Profile|null>(null);
  const [educationRecords,setEducationRecords]=useState<EducationRecord[]>([]);
  const [educationSubtab,setEducationSubtab]=useState<"Overview"|"History"|"Add Education"|"Academic Documents"|"Preview Profile">("Overview");
  const [editingEducation,setEditingEducation]=useState<EducationRecord|null>(null);
  const [selectedAcademicDocs,setSelectedAcademicDocs]=useState<Record<string,string>>({});
  const [academicDocumentType,setAcademicDocumentType]=useState("academic_certificate");
  const [applicationDocumentTypes,setApplicationDocumentTypes]=useState<Record<string,string>>({});

  const [name,setName]=useState("");
  const [country,setCountry]=useState("");
  const [language,setLanguage]=useState("en");
  const [phoneNumber,setPhoneNumber]=useState("");
  const [skills,setSkills]=useState<string[]>([]);
  const [experienceYears,setExperienceYears]=useState("");
  const [languagesText,setLanguagesText]=useState("");
  const [skillDraft,setSkillDraft]=useState("");
  const [preferredCountries,setPreferredCountries]=useState<string[]>([]);
  const [countrySearch,setCountrySearch]=useState("");
  const [alertQuery,setAlertQuery]=useState("");
  const [alertFrequency,setAlertFrequency]=useState("daily");
  const [loading,setLoading]=useState(true);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [notice,setNotice]=useState("");
  const [accountMenuOpen,setAccountMenuOpen]=useState(false);
  const [sidebarCollapsed,setSidebarCollapsed]=useState(false);
  const [mobileSidebarOpen,setMobileSidebarOpen]=useState(false);
  const [nationality,setNationality]=useState("");
  const [preferredCategories,setPreferredCategories]=useState<string[]>([]);
  const [preferredDegrees,setPreferredDegrees]=useState<string[]>([]);
  const [preferredFunding,setPreferredFunding]=useState<string[]>([]);
  const [workStudyPreferences,setWorkStudyPreferences]=useState<string[]>([]);
  const [careerGoals,setCareerGoals]=useState("");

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
      const [me,stats,documentRows,profileRow,educationRows,applicationRows,health]=await Promise.all([
        request("/api/v1/auth/me"),request("/api/v1/dashboard/overview"),request("/api/v1/documents"),
        request("/api/v1/users/me/profile"),request("/api/v1/users/me/education").catch(()=>({items:[]})),
        request("/api/v1/applications"),request("/api/v1/health").catch(()=>null),
      ]);
      setUser(me);setOverview({...stats,documents_uploaded:(documentRows.items||[]).length} as Overview & {documents_uploaded:number});
      setDocuments(documentRows.items||[]);setProfile(profileRow);setEducationRecords(educationRows.items||[]);setApplications(applicationRows||[]);
      setFeatureReadiness(health?.feature_readiness||null);setName(me.full_name);setCountry(me.country_code||"");setLanguage(me.preferred_language||"en");
      setPhoneNumber(profileRow?.phone_number||"");setSkills(profileRow?.skills||[]);setExperienceYears(profileRow?.experience_years==null?"":String(profileRow.experience_years));setLanguagesText(Array.isArray(profileRow?.languages)?profileRow.languages.join(", "):"");setPreferredCountries(profileRow?.preferred_countries||[]);
      setNationality(profileRow?.nationality_code||"");
      const preferences=profileRow?.discovery_preferences||{};
      setPreferredCategories(Array.isArray(preferences.opportunity_categories)?preferences.opportunity_categories:[]);
      setPreferredDegrees(Array.isArray(preferences.degree_levels)?preferences.degree_levels:[]);
      setPreferredFunding(Array.isArray(preferences.funding_types)?preferences.funding_types:[]);
      setWorkStudyPreferences(Array.isArray(preferences.work_study_preferences)?preferences.work_study_preferences:[]);
      setCareerGoals(typeof preferences.career_goals==="string"?preferences.career_goals:"");
    }catch(e){
      const message=e instanceof Error?e.message:"Could not load your account.";
      if(message.toLowerCase().includes("authentication")||message.includes("401"))router.replace("/login");
      else setError(message);
    }finally{setLoading(false);}
  },[request,router]);

  const loadTab=useCallback(async(selected:typeof tab,exploreFilters?:{q:string;kind:string})=>{
    setBusy(true);setError("");
    try{
      if(selected==="Recommendations"){const v=await request("/api/v1/opportunities?page=1&page_size=50&open_now=true");setRecommendedResults(v.items||[]);}
      if(selected==="Explore"){const params=new URLSearchParams({page:String(explorePage),page_size:"30",open_now:"true"});const query=exploreFilters?.q??activeExploreQuery;const kind=exploreFilters?.kind??activeExploreKind;if(query.trim())params.set("q",query.trim());if(kind&&kind!=="all")params.set("kind",kind);const v=await request("/api/v1/opportunities?"+params.toString());setExploreResults(v.items||[]);setExploreTotal(Number(v.total||0));}
      if(selected==="Education"){const [e,d]=await Promise.all([request("/api/v1/users/me/education"),request("/api/v1/documents")]);setEducationRecords(e.items||[]);setDocuments(d.items||[]);}
      if(selected==="Saved"){const v=await request("/api/v1/users/me/saved");setSaved(v.items||[]);}
      if(selected==="Applications"||selected==="Calendar"){
        const [applicationRows,reminderRows,documentRows]=await Promise.all([request("/api/v1/applications"),request("/api/v1/users/me/reminders"),request("/api/v1/documents")]);
        setApplications(applicationRows);setReminders(reminderRows.items||[]);setDocuments(documentRows.items||[]);
      }
      if(selected==="Profile"||selected==="Education"){
        const v=await request("/api/v1/users/me/profile");
        setProfile(v);
        if(v){
          setPhoneNumber(v.phone_number||"");
          setSkills(v.skills||[]);setExperienceYears(v.experience_years==null?"":String(v.experience_years));setLanguagesText(Array.isArray(v.languages)?v.languages.join(", "):"");setPreferredCountries(v.preferred_countries||[]);setNationality(v.nationality_code||"");
          const preferences=v.discovery_preferences||{};
          setPreferredCategories(Array.isArray(preferences.opportunity_categories)?preferences.opportunity_categories as string[]:[]);
          setPreferredDegrees(Array.isArray(preferences.degree_levels)?preferences.degree_levels as string[]:[]);
          setPreferredFunding(Array.isArray(preferences.funding_types)?preferences.funding_types as string[]:[]);
          setWorkStudyPreferences(Array.isArray(preferences.work_study_preferences)?preferences.work_study_preferences as string[]:[]);
          setCareerGoals(typeof preferences.career_goals==="string"?preferences.career_goals:"");
        }
      }
      if(selected==="Alerts"){const v=await request("/api/v1/users/me/alerts");setAlerts(v.items||[]);}
      if(selected==="Documents"){const v=await request("/api/v1/documents");setDocuments(v.items||[]);setOverview(current=>current?({...current,documents_uploaded:(v.items||[]).length} as Overview & {documents_uploaded:number}):current);}
      if(selected==="Notifications"){const v=await request("/api/v1/notifications");setNotifications(v.items||[]);}
    }catch(e){setError(e instanceof Error?e.message:"Could not load dashboard data.");}
    finally{setBusy(false);}
  },[request,explorePage,activeExploreQuery,activeExploreKind]);

  useEffect(()=>{void load();},[load]);
  useEffect(()=>{try{const saved=window.localStorage.getItem("rahgo-site-preferences");if(saved){const parsed=JSON.parse(saved);setSitePreferences(current=>({...current,...parsed}));document.documentElement.dataset.rahgoReducedMotion=String(Boolean(parsed.reduceMotion));}}catch{/* Keep safe defaults when browser storage is unavailable. */}},[]);
  useEffect(()=>{if(user&&tab!=="Overview")void loadTab(tab);},[user,tab,loadTab]);

  const trackOpportunity=async(opportunity:Opportunity)=>{
    setBusy(true);setError("");setNotice("");
    try{await request("/api/v1/applications",{method:"POST",body:JSON.stringify({opportunity_id:opportunity.id,status:"preparing_documents"})});setNotice("Opportunity added to My Applications. You can track its progress there.");await loadTab("Applications");await load();}
    catch(e){const message=e instanceof Error?e.message:"Could not add this opportunity to your applications.";setError(message.toLowerCase().includes("already exists")?"This opportunity is already in your application tracker.":message);}
    finally{setBusy(false);}
  };

  const loadApplicationHistory=async(id:string)=>{
    setBusy(true);setError("");
    try{const result=await request("/api/v1/applications/"+id+"/history");setApplicationHistory(current=>({...current,[id]:result.items||[]}));}
    catch(e){setError(e instanceof Error?e.message:"Could not load application status history.");}
    finally{setBusy(false);}
  };
  const updateApplicationDetails=async(id:string)=>{
    const values=applicationEdits[id];if(!values)return;
    setBusy(true);setError("");setNotice("");
    try{
      await request("/api/v1/applications/"+id,{method:"PATCH",body:JSON.stringify({personal_deadline:values.deadline?new Date(values.deadline).toISOString():null,notes:values.notes.trim()||null})});
      setNotice("Application deadline and notes saved.");await loadTab("Applications");await load();
    }catch(e){setError(e instanceof Error?e.message:"Could not save application details.");}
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
    if(!reminderDeliveryReady){setError("Reminder delivery is not available until Redis, the persistent worker and scheduler pass production readiness checks.");return;}
    const values=reminderInputs[applicationId];
    if(!values?.at||!values.message?.trim()){setError("Choose a reminder date and enter a message.");return;}
    const remindAt=new Date(values.at);
    if(Number.isNaN(remindAt.getTime())||remindAt<=new Date()){setError("Reminder time must be in the future.");return;}
    setBusy(true);setError("");setNotice("");
    try{
      await request("/api/v1/applications/"+applicationId+"/reminders",{method:"POST",body:JSON.stringify({remind_at:remindAt.toISOString(),message:values.message.trim()})});
      setReminderInputs(current=>({...current,[applicationId]:{at:"",message:""}}));
      setNotice("Reminder saved. Delivery will be available after the background scheduler and worker are operational.");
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
  const uploadAcademicFile=async(file:File,educationRecordId:string,selectedType:string)=>{
    if(!documentUploadsEnabled){setError("Private document uploads are unavailable until storage, malware scanning, Redis, the background worker and scheduler are all ready.");return;}
    setBusy(true);setError("");setNotice("");
    try{
      const requestData=await request("/api/v1/documents/upload-url",{method:"POST",body:JSON.stringify({
        filename:file.name,mime_type:file.type,file_size_bytes:file.size,
        document_type:selectedType,education_record_id:educationRecordId,
      })});
      const upload=await fetchWithNetworkDiagnostics(requestData.upload_url,{method:"PUT",headers:requestData.upload_headers,body:file});
      if(!upload.ok)throw new Error("Private storage rejected the academic document upload (HTTP "+upload.status+").");
      await request(requestData.complete_endpoint,{method:"POST"});
      setNotice("Academic document uploaded and linked. It remains private until malware scanning finishes.");
      await loadTab("Education");
    }catch(e){setError(e instanceof Error?e.message:"Academic document upload failed.");throw e;}
    finally{setBusy(false);}
  };
  const saveEducation=async(event:FormEvent<HTMLFormElement>)=>{
    event.preventDefault();const form=event.currentTarget;const data=new FormData(form);
    const value=(key:string)=>String(data.get(key)||"").trim();
    const academicFile=data.get("academic_document");
    const academicType=String(data.get("academic_document_type")||"academic_certificate");
    const checked=(key:string)=>data.get(key)==="on";
    const currentlyStudying=checked("currently_studying");
    const payload={
      education_level:value("education_level"),degree_title:value("degree_title"),
      field_of_study:value("field_of_study")||null,specialization:value("specialization")||null,subjects:value("subjects").split(",").map(item=>item.trim()).filter(Boolean),
      institution_name:value("institution_name"),country_code:value("country_code")||null,
      city:value("city")||null,institution_type:value("institution_type")||null,
      study_mode:value("study_mode"),start_month:value("start_month")?Number(value("start_month")):null,
      start_year:value("start_year")?Number(value("start_year")):null,
      end_month:currentlyStudying||!value("end_month")?null:Number(value("end_month")),
      end_year:currentlyStudying||!value("end_year")?null:Number(value("end_year")),
      currently_studying:currentlyStudying,result_status:currentlyStudying?"in_progress":value("result_status"),
      grade_value:value("grade_value")||null,grading_scale:value("grading_scale")||null,
      percentage:value("percentage")?Number(value("percentage")):null,
      class_division:value("class_division")||null,notes:value("notes")||null,
      is_public:checked("is_public"),is_highest:checked("is_highest"),
    };
    setBusy(true);setError("");setNotice("");
    try{
      const savedRecord=await request(editingEducation?"/api/v1/users/me/education/"+editingEducation.id:"/api/v1/users/me/education",{
        method:editingEducation?"PATCH":"POST",body:JSON.stringify(payload)
      });
      setNotice(editingEducation?"Education record updated.":"Education record added.");
      setEditingEducation(null);setEducationSubtab("History");form.reset();
      if(academicFile instanceof File&&academicFile.size>0){
        try{await uploadAcademicFile(academicFile,savedRecord.id,academicType);}catch{/* The education record is saved; the upload error is shown separately. */}
      }else{await loadTab("Education");}
    }catch(e){setError(e instanceof Error?e.message:"Could not save education record.");}
    finally{setBusy(false);}
  };
  const deleteEducation=async(record:EducationRecord)=>{
    if(!window.confirm("Delete "+record.degree_title+" from your education history? Attached documents will remain in My Documents but will no longer be linked to this record."))return;
    setBusy(true);setError("");setNotice("");
    try{await request("/api/v1/users/me/education/"+record.id,{method:"DELETE"});setNotice("Education record deleted.");await loadTab("Education");}
    catch(e){setError(e instanceof Error?e.message:"Could not delete education record.");}
    finally{setBusy(false);}
  };
  const attachAcademicDocument=async(recordId:string)=>{
    const documentId=selectedAcademicDocs[recordId];if(!documentId)return;
    setBusy(true);setError("");setNotice("");
    try{await request("/api/v1/users/me/education/"+recordId+"/documents/"+documentId,{method:"POST"});setNotice("Academic document attached.");setSelectedAcademicDocs(current=>({...current,[recordId]:""}));await loadTab("Education");}
    catch(e){setError(e instanceof Error?e.message:"Could not attach document.");}
    finally{setBusy(false);}
  };
  const saveProfile=async(event:FormEvent<HTMLFormElement>)=>{
    event.preventDefault();setBusy(true);setError("");setNotice("");
    const payload={
      country_code:country||null,preferred_language:language,nationality_code:nationality||null,
      phone_number:phoneNumber.trim()||null,
      skills:Array.from(new Set(skills.map(v=>v.trim()).filter(Boolean))),
      experience_years:experienceYears.trim()?Number(experienceYears):null,
      languages:Array.from(new Set(languagesText.split(",").map(value=>value.trim()).filter(Boolean))),
      preferred_countries:preferredCountries,
      discovery_preferences:{...(profile?.discovery_preferences||{}),opportunity_categories:preferredCategories,degree_levels:preferredDegrees,funding_types:preferredFunding,work_study_preferences:workStudyPreferences,career_goals:careerGoals.trim()},
    };
    try{await request("/api/v1/users/me/profile",{method:"PATCH",body:JSON.stringify(payload)});setNotice("Profile saved.");await loadTab("Profile");}
    catch(e){setError(e instanceof Error?e.message:"Could not save profile.");}
    finally{setBusy(false);}
  };
  const createAlert=async(event:React.FormEvent<HTMLFormElement>)=>{
    event.preventDefault();if(!alertQuery.trim()){setError("Enter a keyword or topic for this alert.");return;}
    setBusy(true);setError("");
    try{await request("/api/v1/users/me/alerts",{method:"POST",body:JSON.stringify({query_payload:{q:alertQuery.trim(),kind:exploreKind!=="all"?exploreKind:undefined},frequency:alertFrequency})});setAlertQuery("");setNotice("Search alert created.");await loadTab("Alerts");await load();}
    catch(e){setError(e instanceof Error?e.message:"Could not create alert.");}
    finally{setBusy(false);}
  };
  const deleteAlert=async(id:string)=>{
    setBusy(true);
    try{await request("/api/v1/users/me/alerts/"+id,{method:"DELETE"});setNotice("Alert deleted.");await loadTab("Alerts");await load();}
    catch(e){setError(e instanceof Error?e.message:"Could not delete alert.");}
    finally{setBusy(false);}
  };

  const toggleAlert=async(alert:Alert)=>{
    setBusy(true);setError("");setNotice("");
    try{await request("/api/v1/users/me/alerts/"+alert.id,{method:"PATCH",body:JSON.stringify({is_active:!alert.is_active})});setNotice(alert.is_active?"Search alert paused.":"Search alert resumed.");await loadTab("Alerts");await load();}
    catch(e){setError(e instanceof Error?e.message:"Could not update search alert.");}
    finally{setBusy(false);}
  };

  const uploadDocument=async(event:ChangeEvent<HTMLInputElement>,educationRecordId?:string,selectedType?:string,applicationId?:string)=>{
    if(!documentUploadsEnabled){event.target.value="";setError("Private document uploads are unavailable until storage, malware scanning, Redis, the background worker and scheduler are all ready.");return;}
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
          document_type:selectedType||documentType,
          education_record_id:educationRecordId||null,
          application_id:applicationId||null,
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
      await loadTab(educationRecordId?"Education":"Documents");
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

  const exportAccountData=async()=>{
    setBusy(true);setError("");setNotice("");
    try{
      const response=await fetchWithNetworkDiagnostics(api+"/api/v1/users/me/export",{credentials:"include",headers:{"Accept":"application/json"}});
      if(!response.ok){const data=await response.json().catch(()=>({}));throw new Error(typeof data.detail==="string"?data.detail:"Account export failed with HTTP "+response.status+".");}
      const blob=await response.blob();
      const url=window.URL.createObjectURL(blob);
      const anchor=document.createElement("a");
      anchor.href=url;anchor.download="rahgo-account-export-"+new Date().toISOString().slice(0,10)+".json";
      document.body.appendChild(anchor);anchor.click();anchor.remove();window.URL.revokeObjectURL(url);
      setNotice("Your account data export has been prepared. Private file contents are not included; document metadata is included.");
    }catch(e){setError(e instanceof Error?e.message:"Could not export account data.");}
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

  const dashboardNavGroups:{heading:string;items:DashboardNavItem[]}[]=[
    {heading:"",items:[{label:"Overview",icon:LayoutDashboard,tab:"Overview" as const}]},
    {heading:"MY ACCOUNT",items:[{label:"My Profile",icon:UserRound,href:"/dashboard/profile"},{label:"My Education",icon:GraduationCap,tab:"Education" as const},{label:"My Documents",icon:FileText,tab:"Documents" as const}]},
    {heading:"OPPORTUNITIES",items:[{label:"Explore Opportunities",icon:Compass,tab:"Explore" as const},{label:"Recommended for Me",icon:Sparkles,tab:"Recommendations" as const},{label:"Saved Opportunities",icon:Bookmark,tab:"Saved" as const},{label:"Universities",icon:Building2,href:"/dashboard/universities"}]},
    {heading:"REGIONAL OPPORTUNITIES",items:[{label:"Pakistan Jobs",icon:BriefcaseBusiness,href:"/jobs/pakistan"},{label:"International Jobs",icon:Globe2,href:"/jobs/international"},{label:"Pakistan Internships",icon:BriefcaseBusiness,href:"/internships/pakistan"},{label:"International Internships",icon:Globe2,href:"/internships/international"}]},
    {heading:"APPLICATION MANAGEMENT",items:[{label:"My Applications",icon:BriefcaseBusiness,tab:"Applications" as const},{label:"Application Calendar",icon:CalendarDays,tab:"Calendar" as const},{label:"Notifications",icon:Bell,tab:"Notifications" as const}]},
    {heading:"SERVICES",items:[{label:"Career Services",icon:BookOpen,tab:"Career Services" as const},{label:"Billing & Subscription",icon:CreditCard,tab:"Billing" as const}]},
    {heading:"SUPPORT & SETTINGS",items:[{label:"Help & Support",icon:HelpCircle,tab:"Help" as const},{label:"Settings",icon:SlidersHorizontal,tab:"Settings" as const}]},
  ];
  const activeTab=(value:string)=>tab===value;
  const chooseTab=(value:typeof tab)=>{setTab(value);setMobileSidebarOpen(false);};
  const profileChecks=[
    Boolean(user.full_name),Boolean(user.email),Boolean(phoneNumber),Boolean(country),
    Boolean(profile?.nationality_code),Boolean(language),Boolean(skills.length),
    Boolean(experienceYears.trim()),Boolean(languagesText.trim()),Boolean(careerGoals.trim()),
    Boolean(preferredCountries.length),Boolean(preferredCategories.length),
  ];
  const profileProgress=Math.round(profileChecks.filter(Boolean).length/profileChecks.length*100);
  const highestEducation=educationRecords.find(record=>record.is_highest)||null;
  const educationProgressChecks=highestEducation?[Boolean(highestEducation.education_level),Boolean(highestEducation.degree_title),Boolean(highestEducation.institution_name),Boolean(highestEducation.field_of_study),Boolean(highestEducation.country_code),Boolean(highestEducation.start_year),Boolean(highestEducation.currently_studying||highestEducation.end_year),Boolean(highestEducation.city),Boolean(highestEducation.documents.length)]:[];
  const educationProgress=highestEducation?Math.round(educationProgressChecks.filter(Boolean).length/educationProgressChecks.length*100):0;
  const formatEducationDate=(month?:number|null,year?:number|null)=>[month?new Date(2000,month-1).toLocaleString("en",{month:"short"}):null,year].filter(Boolean).join(" ")||"Not provided";
  const educationLabel=(level:string)=>educationLevels.find(([key])=>key===level)?.[1]||statusLabel(level);
  const recommendationScore=(item:Opportunity)=>{const text=[item.title,item.description||"",item.eligibility_summary||"",item.kind].join(" ").toLowerCase();return ((profile?.preferred_countries||[]).some(code=>code.toLowerCase()===(item.country_code||"").toLowerCase())?3:0) + (profile?.skills||[]).filter(skill=>text.includes(skill.toLowerCase())).length + (profile?.field_of_study&&text.includes(profile.field_of_study.toLowerCase())?2:0);};
  const recommendationLabel=(item:Opportunity)=>{const hasSignals=Boolean(profile?.preferred_countries?.length||profile?.skills?.length||profile?.field_of_study);const score=recommendationScore(item);return !hasSignals?"Not enough profile information":score>=4?"Strong preference match":score>0?"Possible preference match":"No preference overlap identified";};
  const recommendedMatches=[...recommendedResults].sort((a,b)=>recommendationScore(b)-recommendationScore(a));
  const updateSitePreference=(key:keyof typeof sitePreferences,value:boolean)=>setSitePreferences(current=>{const next={...current,[key]:value};try{window.localStorage.setItem("rahgo-site-preferences",JSON.stringify(next));}catch{};document.documentElement.dataset.rahgoReducedMotion=String(next.reduceMotion);return next;});


  return <div className={`rahgo-workspace${sidebarCollapsed?" is-sidebar-collapsed":""}${mobileSidebarOpen?" is-sidebar-open":""}`}>
    {mobileSidebarOpen&&<button type="button" className="rahgo-workspace-sidebar-backdrop" aria-label="Close navigation menu" onClick={()=>setMobileSidebarOpen(false)}/>}
    <aside className="rahgo-workspace-sidebar">
      <Link href="/dashboard" className="rahgo-workspace-brand"><BrandMark className="rahgo-workspace-brand-mark" /><span>RAHGO<small>STUDENT WORKSPACE</small></span></Link>
      <div className="rahgo-workspace-user"><span className="rahgo-workspace-avatar">{user.full_name.split(" ").map(part=>part[0]).slice(0,2).join("").toUpperCase()}</span><span><strong>{user.full_name}</strong><small>{user.email}</small></span></div>
      <nav className="rahgo-workspace-nav rahgo-workspace-nav-full" aria-label="Student workspace">
        {dashboardNavGroups.map(group=><div className="rahgo-workspace-nav-group" key={group.heading||"overview"}>{group.heading&&<span className="rahgo-workspace-nav-label">{group.heading}</span>}{group.items.map(({label,icon:Icon,tab:target,href})=>href?<Link key={label} href={href} className={(href==="/dashboard/profile"&&activeTab("Profile"))||(href==="/dashboard/universities"&&activeTab("Universities"))?"active":""} aria-current={(href==="/dashboard/profile"&&activeTab("Profile"))||(href==="/dashboard/universities"&&activeTab("Universities"))?"page":undefined} onClick={()=>setMobileSidebarOpen(false)}><Icon size={16}/><span>{label}</span></Link>:<button key={label} type="button" className={activeTab(target!)?"active":""} aria-current={activeTab(target!)?"page":undefined} onClick={()=>chooseTab(target!)}><Icon size={16}/><span>{label}</span></button>)}</div>)}
      </nav>
      <div className="rahgo-workspace-sidebar-bottom"><button type="button" onClick={logout}><LogOut size={15}/> Logout</button></div>
    </aside>
    <main className="rahgo-workspace-main">
      <header className="rahgo-workspace-topbar"><div className="rahgo-workspace-topbar-heading"><button type="button" className="rahgo-workspace-sidebar-toggle" aria-label={mobileSidebarOpen?"Close navigation":sidebarCollapsed?"Expand sidebar":"Collapse sidebar"} aria-expanded={mobileSidebarOpen||!sidebarCollapsed} onClick={()=>{if(window.matchMedia("(max-width: 900px)").matches)setMobileSidebarOpen(v=>!v);else setSidebarCollapsed(v=>!v);}}><Menu size={17}/></button><div><span>RAHGO · STUDENT WORKSPACE</span><h1>{tab==="Overview"?"Welcome back, "+user.full_name.split(" ")[0]:tab}</h1><p>Your next opportunity starts here. Discover, prepare and keep everything organised.</p></div></div><div className="rahgo-workspace-top-actions"><button type="button" onClick={()=>chooseTab("Explore")}><Search size={15}/> Explore opportunities</button><button type="button" aria-label="Notifications" onClick={()=>chooseTab("Notifications")}><Bell size={16}/></button><label className="rahgo-workspace-language"><Globe2 size={14}/><select aria-label="Preferred language" value={language} onChange={async e=>{setLanguage(e.target.value);try{await request("/api/v1/users/me/profile",{method:"PATCH",body:JSON.stringify({preferred_language:e.target.value})});setNotice("Language preference saved.");}catch(err){setError(err instanceof Error?err.message:"Could not save language.");}}}>{launchLanguages.map(l=><option key={l.code} value={l.code}>{l.name}</option>)}</select></label><div className="rahgo-workspace-account"><button type="button" onClick={()=>setAccountMenuOpen(v=>!v)}><span className="rahgo-workspace-avatar small">{user.full_name.split(" ").map(part=>part[0]).slice(0,2).join("").toUpperCase()}</span>{user.full_name.split(" ")[0]}<ChevronRight size={13}/></button>{accountMenuOpen&&<div><button onClick={()=>{setTab("Profile");setAccountMenuOpen(false)}}>My profile</button><button onClick={()=>{setTab("Settings");setAccountMenuOpen(false)}}>Settings</button><button onClick={logout}>Logout</button></div>}</div></div></header>
      {tab==="Universities"&&<section className="rahgo-user-data-card rahgo-dashboard-universities"><div className="rahgo-user-section-heading"><Building2 size={19}/><div><h2>Universities</h2><p>Browse university profiles from the verified RAHGO directory. Profiles appear only after official-source checks and administrator approval.</p></div></div><UniversityDirectoryFeed endpoint="/api/v1/universities"/></section>}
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
          <button onClick={()=>setTab("Documents")}><span className="action-icon teal"><FileText size={20}/></span><strong>Manage documents</strong><small>Review your private files and academic attachments</small><ChevronRight size={17}/></button>
          <button onClick={()=>setTab("Education")}><span className="action-icon violet"><GraduationCap size={20}/></span><strong>Add education</strong><small>Add or manage multiple qualifications</small><ChevronRight size={17}/></button>
        </div>
        <div className="rahgo-workspace-bottom-grid">
          <section className="rahgo-workspace-panel"><div><h2>Quick setup</h2><p>Three useful actions to get started.</p></div><button onClick={()=>setTab("Profile")}><CheckCircle2 size={16}/> Complete your profile <ChevronRight size={15}/></button><button type="button" onClick={()=>{setSelectedOpportunity(null);setTab("Explore");}}><Compass size={16}/> Explore opportunities <ChevronRight size={15}/></button><button onClick={()=>setTab("Alerts")}><BellRing size={16}/> Create an opportunity alert <ChevronRight size={15}/></button></section>
          <section className="rahgo-workspace-panel"><div><h2>Your activity</h2><p>A live summary of your workspace.</p></div><p><Bookmark size={15}/> {overview.saved_opportunities} saved opportunities</p><p><BriefcaseBusiness size={15}/> {overview.applications} tracked applications</p><p><CalendarClock size={15}/> {overview.upcoming_deadlines} upcoming deadlines</p></section>
        </div>
      </section>}
    {tab==="Explore"&&<section className="rahgo-user-data-card rahgo-dashboard-explore">
      <div className="rahgo-user-section-heading"><Compass size={19}/><div><h2>Explore opportunities</h2><p>Search verified public opportunities without leaving your student workspace. Select a listing to review its details and application source.</p></div></div>
      <p className="rahgo-dashboard-explore-count">Showing {exploreResults.length} of {exploreTotal} currently open, verified opportunities · Page {explorePage} of {Math.max(1,Math.ceil(exploreTotal/30))}</p>
      <form className="rahgo-dashboard-explore-search" onSubmit={event=>{event.preventDefault();setSelectedOpportunity(null);setExplorePage(1);setActiveExploreQuery(exploreQuery);setActiveExploreKind(exploreKind);void loadTab("Explore",{q:exploreQuery,kind:exploreKind});}}>
        <input value={exploreQuery} onChange={e=>setExploreQuery(e.target.value)} placeholder="Search jobs, internships, scholarships…" aria-label="Search opportunities"/>
        <select value={exploreKind} onChange={e=>setExploreKind(e.target.value)} aria-label="Opportunity category"><option value="all">All categories</option><option value="job">Jobs</option><option value="internship">Internships</option><option value="scholarship">Scholarships</option><option value="fellowship">Fellowships</option><option value="grant">Grants</option><option value="research">Research</option><option value="admission">Admissions</option></select>
        <button type="submit" disabled={busy}><Search size={15}/> Search</button>
        <label className="rahgo-explore-sort">Sort results<select value={exploreSort} onChange={e=>setExploreSort(e.target.value as typeof exploreSort)}><option value="deadline_soon">Deadline: soonest</option><option value="deadline_late">Deadline: latest</option><option value="title">Title: A–Z</option></select></label>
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
        <p><strong>Verification freshness:</strong> {selectedOpportunity.last_verified_at?"Verified "+deadline(selectedOpportunity.last_verified_at):selectedOpportunity.last_checked_at?"Last checked "+deadline(selectedOpportunity.last_checked_at):"Not stated"}</p>
        {selectedOpportunity.required_documents?.length?<div><strong>Provider-stated required documents</strong><ul>{selectedOpportunity.required_documents.map((document,index)=><li key={index}>{document}</li>)}</ul></div>:<p><strong>Required documents:</strong> Not stated by the provider. Check the official listing.</p>}
        {selectedOpportunity.original_source_url&&<p><a href={selectedOpportunity.original_source_url} target="_blank" rel="noopener noreferrer">View original source</a></p>}
        <div className="rahgo-dashboard-apply-actions">
          <button type="button" onClick={()=>void trackOpportunity(selectedOpportunity)} disabled={busy}><Bookmark size={15}/> Add to My Applications</button>
          <a href={selectedOpportunity.application_url||selectedOpportunity.official_url} target="_blank" rel="noopener noreferrer">Apply on official site <ArrowUpRight size={15}/></a>
        </div>
        <small>RAHGO keeps your application records and profile here. The official provider receives applications on its own website; RAHGO cannot submit an external provider form on your behalf.</small>
      </div>:busy?<p>Loading opportunities…</p>:exploreResults.length===0?<p>No verified opportunities match this search yet. Try another keyword or category.</p>:<><div className="rahgo-dashboard-opportunity-list">{[...exploreResults].sort((a,b)=>exploreSort==="title"?a.title.localeCompare(b.title):exploreSort==="deadline_late"?(b.deadline?new Date(b.deadline).getTime():0)-(a.deadline?new Date(a.deadline).getTime():0):(a.deadline?new Date(a.deadline).getTime():Number.MAX_SAFE_INTEGER)-(b.deadline?new Date(b.deadline).getTime():Number.MAX_SAFE_INTEGER)).map(opportunity=><article className="rahgo-dashboard-opportunity-card" key={opportunity.id}>
        <div><span className="rahgo-dashboard-kind">{statusLabel(opportunity.kind)}</span><h3>{opportunity.title}</h3><p>{opportunity.provider_name||"Provider not specified"} · {opportunity.country_code||"Location not specified"}</p><small>Deadline: {deadline(opportunity.deadline)}</small><small>{opportunity.last_verified_at?"Verified: "+deadline(opportunity.last_verified_at):opportunity.last_checked_at?"Last checked: "+deadline(opportunity.last_checked_at):"Verification date not stated"}</small></div>
        <button type="button" onClick={()=>setSelectedOpportunity(opportunity)}>View opportunity <ChevronRight size={14}/></button>
      </article>)}</div><div className="rahgo-explore-pagination"><button type="button" disabled={busy||explorePage<=1} onClick={()=>setExplorePage(page=>Math.max(1,page-1))}>Previous</button><span>Page {explorePage} of {Math.max(1,Math.ceil(exploreTotal/30))}</span><button type="button" disabled={busy||explorePage>=Math.ceil(exploreTotal/30)} onClick={()=>setExplorePage(page=>page+1)}>Next</button></div></>}
    </section>}
    {tab==="Saved"&&<section className="rahgo-user-data-card"><h2>Saved opportunities</h2>{busy?<p>Loading…</p>:saved.length===0?<p>No saved opportunities yet. Browse published listings and save ones you may apply for.</p>:saved.map(item=><article className="rahgo-user-item" key={item.opportunity.id}><div><strong>{item.opportunity.title}</strong><small>{item.opportunity.kind} · {item.opportunity.country_code||"Country not specified"} · Deadline: {deadline(item.opportunity.deadline)}</small><Link href={"/opportunity/"+item.opportunity.slug}>View opportunity</Link></div><button onClick={()=>void removeSaved(item.opportunity.id)} disabled={busy}>Remove saved</button></article>)}</section>}
    {tab==="Applications"&&<section className="rahgo-user-data-card"><div className="rahgo-user-section-heading"><CalendarClock size={18}/><div><h2>Application tracker and reminders</h2><p>Track your own progress and save personal deadlines. Statuses are self-reported by you. Reminder delivery is unavailable until the background scheduler and worker are operational.</p></div></div>{busy?<p>Loading…</p>:applications.length===0?<p>You have no application records yet. Open a saved listing and add it to your tracker.</p>:applications.map(item=><article className="rahgo-user-item rahgo-application-item" key={item.id}><div><strong>{item.opportunity.title}</strong><small>{item.opportunity.kind} · Personal deadline: {deadline(item.personal_deadline)}</small><Link href={"/opportunity/"+item.opportunity.slug}>Open listing</Link><a href={item.opportunity.official_url} target="_blank" rel="noopener noreferrer">Official provider application page <ArrowUpRight size={12}/></a>{item.opportunity.required_documents?.length?<div className="rahgo-application-requirements"><strong>Provider-stated requirements</strong><ul>{item.opportunity.required_documents.map((required,index)=><li key={index}>{required}</li>)}</ul></div>:<small>Required documents are not stated in the provider data. Check the official listing before applying.</small>}<div className="rahgo-application-document-controls"><label>Document category<select value={applicationDocumentTypes[item.id]||"cv"} onChange={e=>setApplicationDocumentTypes(current=>({...current,[item.id]:e.target.value}))} disabled={busy||!documentUploadsEnabled}><option value="cv">CV / Resume</option><option value="cover_letter">Cover letter</option><option value="motivation_letter">Motivation letter</option><option value="academic_certificate">Academic certificate</option><option value="academic_transcript">Transcript</option><option value="language_test">Language certificate</option><option value="recommendation_letter">Recommendation letter</option><option value="experience_certificate">Experience certificate</option><option value="portfolio">Portfolio</option><option value="supporting_evidence">Other supporting evidence</option></select></label><label className="rahgo-application-document-upload">Attach application document<input type="file" accept=".pdf,.docx,.txt,.png,.jpg,.jpeg,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain,image/png,image/jpeg" disabled={busy||!documentUploadsEnabled} onChange={event=>void uploadDocument(event,undefined,applicationDocumentTypes[item.id]||"cv",item.id)}/></label></div><div className="rahgo-application-linked-documents"><strong>Documents linked to this application</strong>{documents.filter(document=>document.application_id===item.id).length===0?<small>No documents attached.</small>:documents.filter(document=>document.application_id===item.id).map(document=><div key={document.id}><span>{document.filename} · {document.document_type.replaceAll("_"," ")}</span><small>{document.scan_status.replaceAll("_"," ")}</small>{document.download_available&&<button type="button" onClick={()=>void downloadDocument(document.id)} disabled={busy}>Download</button>}</div>)}</div>{item.notes&&<small>{item.notes}</small>}<div className="rahgo-reminder-list">{reminders.filter(reminder=>reminder.application_id===item.id).map(reminder=><div className="rahgo-reminder-row" key={reminder.id}><span><CalendarClock size={12}/>{new Date(reminder.remind_at).toLocaleString()} · {reminder.message}{reminder.sent_at?" · Sent":""}</span>{!reminder.sent_at&&<button type="button" onClick={()=>void deleteReminder(reminder)} disabled={busy}>Remove</button>}</div>)}</div><div className="rahgo-application-edit-form"><label>Personal deadline<input type="datetime-local" value={applicationEdits[item.id]?.deadline??(item.personal_deadline?new Date(item.personal_deadline).toISOString().slice(0,16):"")} onChange={e=>setApplicationEdits(current=>({...current,[item.id]:{deadline:e.target.value,notes:current[item.id]?.notes??item.notes??""}}))} disabled={busy}/></label><label>Application notes<textarea rows={2} maxLength={5000} value={applicationEdits[item.id]?.notes??item.notes??""} onChange={e=>setApplicationEdits(current=>({...current,[item.id]:{deadline:current[item.id]?.deadline??(item.personal_deadline?new Date(item.personal_deadline).toISOString().slice(0,16):""),notes:e.target.value}}))} disabled={busy}/></label><button type="button" onClick={()=>void updateApplicationDetails(item.id)} disabled={busy}>Save application details</button></div><div className="rahgo-reminder-form"><label>Reminder time<input type="datetime-local" value={reminderInputs[item.id]?.at||""} onChange={e=>setReminderInput(item.id,"at",e.target.value)} disabled={busy}/></label><label>Reminder message<input value={reminderInputs[item.id]?.message||""} onChange={e=>setReminderInput(item.id,"message",e.target.value)} placeholder="e.g. Finish motivation letter" maxLength={240} disabled={busy}/></label><button type="button" onClick={()=>void createReminder(item.id)} disabled={busy||!reminderDeliveryReady}>Schedule reminder</button>{!reminderDeliveryReady&&<small>Reminder delivery is currently unavailable; the service infrastructure has not passed readiness checks.</small>}</div></div><div className="rahgo-application-status-control"><label>Student-updated status<select value={item.status} onChange={e=>void changeStatus(item.id,e.target.value)} disabled={busy}>{statuses.map(v=><option key={v} value={v}>{statusLabel(v)}</option>)}</select><small>This is your own tracking status, not a provider-confirmed result.</small></label><button type="button" onClick={()=>void loadApplicationHistory(item.id)} disabled={busy}>View status history</button>{applicationHistory[item.id]&&<ol className="rahgo-application-history">{applicationHistory[item.id].map((event,index)=><li key={index}><strong>{statusLabel(event.to_status)}</strong><small>{event.from_status?statusLabel(event.from_status)+" → ":"Initial status · "}{new Date(event.changed_at).toLocaleString()}</small></li>)}</ol>}</div></article>)}</section>}
    {tab==="Education"&&<section className="rahgo-user-data-card rahgo-education-workspace">
      <div className="rahgo-user-section-heading"><GraduationCap size={20}/><div><h2>My Education</h2><p>Manage your academic qualifications and build your education profile for global opportunities.</p></div></div>
      <div className="rahgo-education-summary"><div><span>EDUCATION PROFILE</span><strong>{educationRecords.length} qualification{educationRecords.length===1?"":"s"} added</strong><small>Up to 30 records · Private by default</small></div><div><span>PROFILE COMPLETION</span><strong>{educationProgress}%</strong><div className="rahgo-education-progress"><i style={{width:educationProgress+"%"}}/></div></div></div>
      <nav className="rahgo-education-tabs" aria-label="Education sections">{(["Overview","History","Add Education","Academic Documents","Preview Profile"] as const).map(item=><button type="button" key={item} className={educationSubtab===item?"active":""} onClick={()=>{setEducationSubtab(item);if(item==="Add Education")setEditingEducation(null);}}>{item}</button>)}</nav>
      {educationSubtab==="Overview"&&<div className="rahgo-education-overview">
        <article className="rahgo-education-highest"><span>HIGHEST EDUCATION LEVEL</span>{highestEducation?<><h3>{educationLabel(highestEducation.education_level)}</h3><strong>{highestEducation.degree_title}</strong><p>{highestEducation.field_of_study||"Field not specified"} · {statusLabel(highestEducation.result_status)}</p><small>{highestEducation.institution_name} · {highestEducation.end_year||highestEducation.start_year||"Dates not provided"}</small><button type="button" onClick={()=>{setEditingEducation(highestEducation);setEducationSubtab("Add Education");}}>Edit highest qualification</button></>:<><h3>No highest qualification selected</h3><p>Add your first qualification to build your education profile.</p></>}<button type="button" onClick={()=>{setEditingEducation(null);setEducationSubtab("Add Education");}}>+ Add Education</button></article>
        <article className="rahgo-education-overview-card"><h3>Your education history</h3>{educationRecords.length===0?<p>No education records saved yet.</p>:educationRecords.slice(0,3).map(record=><div key={record.id}><strong>{record.degree_title}</strong><small>{statusLabel(record.result_status)} · {record.institution_name}</small></div>)}<button type="button" onClick={()=>setEducationSubtab("History")}>View all education records</button></article>
      </div>}
      {educationSubtab==="History"&&<div className="rahgo-education-history"><div className="rahgo-education-section-head"><div><h3>Your education history</h3><p>Qualifications are ordered from most recent to oldest.</p></div><button type="button" onClick={()=>{setEditingEducation(null);setEducationSubtab("Add Education");}}>+ Add Education</button></div>
        {educationRecords.length===0?<p>No qualifications have been added. Select Add Education to create your first record.</p>:educationRecords.map(record=><article className="rahgo-education-record" key={record.id}><div className="rahgo-education-record-main"><div className="rahgo-education-record-tags"><span>{educationLabel(record.education_level)}</span>{record.is_highest&&<b>Highest qualification</b>}{record.currently_studying&&<em>Currently studying</em>}</div><h3>{record.degree_title}</h3><strong>{record.institution_name}</strong><p>{[record.field_of_study,record.specialization,(record.subjects||[]).join(", "),record.city,record.country_code].filter(Boolean).join(" · ")||"Study details not provided"}</p><small>{formatEducationDate(record.start_month,record.start_year)} – {record.currently_studying?"Present":formatEducationDate(record.end_month,record.end_year)} · {statusLabel(record.result_status)}</small>{record.grade_value&&<small>Grade: {record.grade_value}{record.grading_scale?" / "+record.grading_scale:""}{record.percentage!==null&&record.percentage!==undefined?" · "+record.percentage+"%":""}</small>}<small>Verification: {statusLabel(record.verification_status)} · {record.documents.length} academic document{record.documents.length===1?"":"s"}</small></div><div className="rahgo-education-record-actions"><button type="button" onClick={()=>{setEditingEducation(record);setEducationSubtab("Add Education");}}>Edit</button><button type="button" onClick={()=>void deleteEducation(record)}>Delete</button></div></article>)}
      </div>}
      {educationSubtab==="Add Education"&&<form className="rahgo-education-form" onSubmit={saveEducation}>
        <div className="rahgo-education-section-head"><div><h3>{editingEducation?"Edit qualification":"Add education"}</h3><p>Each qualification is saved as a separate private record. GPA and percentage are optional.</p></div>{editingEducation&&<button type="button" onClick={()=>{setEditingEducation(null);setEducationSubtab("History");}}>Cancel edit</button>}</div>
        {!documentUploadsEnabled&&<div className="rahgo-document-readiness" role="status"><strong>Document uploads are temporarily unavailable.</strong><span>New files can be added only after private storage, ClamAV malware scanning, Redis, the background worker and scheduler pass live readiness checks. You can still manage your education records and view existing attachments.</span></div>}
        <div className="rahgo-education-form-grid">
          <label>Education level<select name="education_level" required defaultValue={editingEducation?.education_level||"higher_secondary"}>{educationLevels.map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label>
          <label>Qualification / degree title<input name="degree_title" required maxLength={180} defaultValue={editingEducation?.degree_title||""} placeholder="e.g. FSc Pre-Medical, BS Computer Science"/></label>
          <label>Field of study / major<input name="field_of_study" defaultValue={editingEducation?.field_of_study||""} placeholder="e.g. Science"/></label>
          <label>Specialization<input name="specialization" defaultValue={editingEducation?.specialization||""}/></label>
          <label>Subjects (comma-separated)<input name="subjects" defaultValue={editingEducation?.subjects?.join(", ")||""} placeholder="e.g. Mathematics, Physics, Computer Science"/></label>
          <label>Institution name<input name="institution_name" required defaultValue={editingEducation?.institution_name||""}/></label>
          <label>Country<select name="country_code" defaultValue={editingEducation?.country_code||""}><option value="">Select country</option>{studyDestinations.map(country=><option key={country.code} value={country.code}>{country.name}</option>)}</select></label>
          <label>City<input name="city" defaultValue={editingEducation?.city||""}/></label>
          <label>Institution type (optional)<select name="institution_type" defaultValue={editingEducation?.institution_type||""}><option value="">Not specified</option><option value="school">School</option><option value="college">College</option><option value="university">University</option><option value="training_provider">Training provider</option><option value="online_provider">Online provider</option><option value="other">Other</option></select></label>
          <label>Study mode<select name="study_mode" defaultValue={editingEducation?.study_mode||"full_time"}><option value="full_time">Full-time</option><option value="part_time">Part-time</option><option value="distance">Distance</option><option value="online">Online</option></select></label>
          <label>Start month<select name="start_month" defaultValue={editingEducation?.start_month?.toString()||""}><option value="">Month</option>{monthOptions.map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></label>
          <label>Start year<input name="start_year" type="number" min="1900" max="2100" defaultValue={editingEducation?.start_year||""}/></label>
          <label>End month<select name="end_month" defaultValue={editingEducation?.end_month?.toString()||""}><option value="">Month</option>{monthOptions.map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></label>
          <label>End year<input name="end_year" type="number" min="1900" max="2100" defaultValue={editingEducation?.end_year||""}/></label>
          <label>Result status<select name="result_status" defaultValue={editingEducation?.result_status||"completed"}><option value="completed">Completed</option><option value="in_progress">In Progress</option><option value="discontinued">Discontinued</option></select></label>
          <label>Grade / marks / GPA (optional)<input name="grade_value" defaultValue={editingEducation?.grade_value||""} placeholder="e.g. 3.6, A, 850/1100"/></label>
          <label>Grading scale (optional)<input name="grading_scale" defaultValue={editingEducation?.grading_scale||""} placeholder="e.g. GPA out of 4.0, marks out of 1100"/></label>
          <label>Percentage (optional)<input name="percentage" type="number" min="0" max="100" step="0.01" defaultValue={editingEducation?.percentage??""}/></label>
          <label>Class / division (optional)<input name="class_division" defaultValue={editingEducation?.class_division||""}/></label>
          <label className="wide">Notes<textarea name="notes" rows={3} defaultValue={editingEducation?.notes||""}/></label>
          <label>Academic document (optional)<input name="academic_document" type="file" accept=".pdf,.docx,.txt,.png,.jpg,.jpeg,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain,image/png,image/jpeg" disabled={!documentUploadsEnabled||busy}/></label>
          <label>Document category<select name="academic_document_type" defaultValue="academic_certificate"><option value="academic_certificate">Certificate</option><option value="academic_transcript">Transcript / marksheet</option><option value="enrollment_letter">Enrollment letter</option><option value="academic_other">Other supporting document</option></select></label>
          <div className="rahgo-education-checks"><label><input type="checkbox" name="currently_studying" defaultChecked={editingEducation?.currently_studying||false}/> Currently studying</label><label><input type="checkbox" name="is_highest" defaultChecked={editingEducation?.is_highest||educationRecords.length===0}/> Mark as highest qualification</label><label><input type="checkbox" name="is_public" defaultChecked={editingEducation?.is_public||false}/> Allow public-profile display (private by default)</label></div>
        </div>
        <p className="rahgo-education-private-note">Education records are private by default. RAHGO does not automatically convert grades between grading systems.</p>
        <div className="rahgo-education-form-actions"><button type="submit" disabled={busy}>{busy?<LoaderCircle size={15} className="rahgo-feed-spin"/>:editingEducation?"Save changes":"Save education"}</button><button type="button" onClick={()=>{setEditingEducation(null);setEducationSubtab("History");}}>Cancel</button></div>
      </form>}
      {educationSubtab==="Academic Documents"&&<div className="rahgo-education-documents"><div className="rahgo-education-section-head"><div><h3>Academic documents</h3><p>Documents stay private in My Documents. You can attach existing academic files. New uploads are temporarily disabled until malware scanning is ready.</p></div><button type="button" onClick={()=>setTab("Documents")}>Open My Documents</button></div>
        {educationRecords.length===0?<p>Add an education record before attaching academic documents.</p>:educationRecords.map(record=><article key={record.id} className="rahgo-education-document-group"><h4>{record.degree_title} · {record.institution_name}</h4>{record.documents.length===0?<p>No academic documents attached.</p>:record.documents.map(doc=><div key={doc.id}><FileText size={14}/><span>{doc.filename}</span><small>{doc.document_type.replaceAll("_"," ")} · {doc.scan_status}</small></div>)}<div className="rahgo-education-attach-row"><select value={selectedAcademicDocs[record.id]||""} onChange={e=>setSelectedAcademicDocs(current=>({...current,[record.id]:e.target.value}))}><option value="">Attach existing document…</option>{documents.filter(doc=>!doc.education_record_id&&!doc.application_id&&["academic","certificate","academic_certificate","academic_transcript","enrollment_letter","academic_other"].includes(doc.document_type)).map(doc=><option key={doc.id} value={doc.id}>{doc.filename}</option>)}</select><button type="button" onClick={()=>void attachAcademicDocument(record.id)} disabled={busy||!selectedAcademicDocs[record.id]}>Attach</button><select value={academicDocumentType} onChange={e=>setAcademicDocumentType(e.target.value)}><option value="academic_certificate">Certificate</option><option value="academic_transcript">Transcript / marksheet</option><option value="enrollment_letter">Enrollment letter</option><option value="academic_other">Other supporting document</option></select><label className="rahgo-education-upload">Upload unavailable<input type="file" disabled accept=".pdf,.docx,.txt,.png,.jpg,.jpeg,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain,image/png,image/jpeg" onChange={e=>void uploadDocument(e,record.id,academicDocumentType)}/></label></div></article>)}
      </div>}
      {educationSubtab==="Preview Profile"&&<div className="rahgo-education-preview"><h3>Education profile preview</h3><p>This is the education information used for opportunity matching. It remains private unless you change each record's visibility.</p>{educationRecords.length===0?<p>No education information to preview.</p>:educationRecords.map(record=><article key={record.id}><span>{educationLabel(record.education_level)}{record.is_highest?" · Highest qualification":""}</span><h4>{record.degree_title}</h4><strong>{record.institution_name}</strong><p>{record.field_of_study||"Field not specified"} · {(record.subjects||[]).join(", ")||"Subjects not specified"} · {record.country_code||"Country not specified"}</p><small>{record.start_year||"Start year not provided"} – {record.currently_studying?"Present":record.end_year||"End year not provided"}</small><small>{record.is_public?"Visible on public profile":"Private"}</small></article>)}</div>}
    </section>}
    {tab==="Profile"&&<section className="rahgo-user-data-card rahgo-profile-workspace">
      <div className="rahgo-user-section-heading"><UserRound size={18}/><div><h2>My Profile</h2><p>Manage your personal details, contact information, skills and opportunity preferences. Education is managed separately in My Education.</p></div></div>
      <form className="rahgo-user-profile-form" onSubmit={saveProfile}>
        <div className="rahgo-profile-section"><div><h3>Personal details</h3><p>Basic information used for your RAHGO account.</p></div><div className="rahgo-profile-fields">
          <label>Full name<input value={name} onChange={e=>setName(e.target.value)} disabled/></label>
          <label>Email<input value={user.email} disabled/></label>
          <label>Mobile number<input type="tel" inputMode="tel" autoComplete="tel" value={phoneNumber} onChange={e=>setPhoneNumber(e.target.value)} placeholder="+923001234567" maxLength={16}/></label>
          <label>Country of residence<select value={country} onChange={e=>setCountry(e.target.value)}><option value="">Select country</option>{studyDestinations.map(c=><option key={c.code} value={c.code}>{c.name}</option>)}</select></label>
          <label>Nationality (optional)<select value={nationality} onChange={e=>setNationality(e.target.value)}><option value="">Select nationality</option>{studyDestinations.map(c=><option key={c.code} value={c.code}>{c.name}</option>)}</select></label>
          <label>Preferred language<select value={language} onChange={e=>setLanguage(e.target.value)}>{launchLanguages.map(l=><option key={l.code} value={l.code}>{l.name}</option>)}</select></label>
        </div></div>
        <div className="rahgo-profile-section"><div><h3>Experience and languages</h3><p>Add your professional experience and the languages you can use for study or work.</p></div><div className="rahgo-profile-fields"><label>Years of experience<input type="number" min="0" max="80" step="0.5" value={experienceYears} onChange={e=>setExperienceYears(e.target.value)} placeholder="e.g. 2"/></label><label>Languages (comma-separated)<input value={languagesText} onChange={e=>setLanguagesText(e.target.value)} maxLength={500} placeholder="e.g. English, Urdu, Pashto"/></label></div></div>
        <div className="rahgo-profile-section"><div><h3>Skills</h3><p>Add skills individually so they can be used for search and matching.</p></div>
          <div className="rahgo-skill-editor"><div className="rahgo-skill-chips">{skills.map(skill=><span key={skill}>{skill}<button type="button" aria-label={"Remove "+skill} onClick={()=>setSkills(rows=>rows.filter(item=>item!==skill))}>×</button></span>)}</div><div className="rahgo-skill-add"><input value={skillDraft} onChange={e=>setSkillDraft(e.target.value)} onKeyDown={e=>{if(e.key==="Enter"){e.preventDefault();const next=skillDraft.trim();if(next&&!skills.some(item=>item.toLowerCase()===next.toLowerCase()))setSkills(rows=>[...rows,next]);setSkillDraft("");}}} placeholder="Type a skill and press Enter"/><button type="button" onClick={()=>{const next=skillDraft.trim();if(next&&!skills.some(item=>item.toLowerCase()===next.toLowerCase()))setSkills(rows=>[...rows,next]);setSkillDraft("");}}>Add skill</button></div><div className="rahgo-suggested-skills"><span>Suggestions</span>{["Communication","Leadership","Problem solving","Research","Python","Data analysis","Cybersecurity","Project management"].filter(item=>!skills.some(skill=>skill.toLowerCase()===item.toLowerCase())).map(item=><button type="button" key={item} onClick={()=>setSkills(rows=>[...rows,item])}>+ {item}</button>)}</div></div>
        </div>
        <div className="rahgo-profile-section"><div><h3>Opportunity preferences</h3><p>Choose countries where you would like to study or work. You can change these any time.</p></div>
          <div className="rahgo-country-picker"><input type="search" value={countrySearch} onChange={e=>setCountrySearch(e.target.value)} placeholder="Search countries…"/><div className="rahgo-country-selected">{preferredCountries.map(code=>{const found=studyDestinations.find(c=>c.code===code);return found?<span key={code}>{found.name}<button type="button" aria-label={"Remove "+found.name} onClick={()=>setPreferredCountries(rows=>rows.filter(v=>v!==code))}>×</button></span>:null;})}</div><div className="rahgo-country-results">{studyDestinations.filter(c=>c.name.toLowerCase().includes(countrySearch.toLowerCase())&&!preferredCountries.includes(c.code)).slice(0,8).map(c=><button type="button" key={c.code} onClick={()=>{setPreferredCountries(rows=>[...rows,c.code]);setCountrySearch("");}}>{c.name}<span>+</span></button>)}</div></div>
          <label className="rahgo-career-goals-field">Career goals (optional)<textarea value={careerGoals} onChange={e=>setCareerGoals(e.target.value)} rows={3} maxLength={2000} placeholder="Describe your study or career goals, target roles, or areas you want to develop."/></label>
          <div className="rahgo-preference-groups">
            <fieldset><legend>Opportunity categories</legend><div>{[["scholarship","Scholarships"],["job","Jobs"],["internship","Internships"],["fellowship","Fellowships"],["grant","Grants"],["research","Research"],["course","Courses"],["competition","Competitions"]].map(([value,label])=><label key={value}><input type="checkbox" checked={preferredCategories.includes(value)} onChange={e=>setPreferredCategories(rows=>e.target.checked?[...rows,value]:rows.filter(v=>v!==value))}/>{label}</label>)}</div></fieldset>
            <fieldset><legend>Degree levels</legend><div>{[["undergraduate","Undergraduate"],["masters","Master's"],["doctoral","Doctoral / PhD"],["postdoctoral","Postdoctoral"],["diploma","Diploma / Certificate"]].map(([value,label])=><label key={value}><input type="checkbox" checked={preferredDegrees.includes(value)} onChange={e=>setPreferredDegrees(rows=>e.target.checked?[...rows,value]:rows.filter(v=>v!==value))}/>{label}</label>)}</div></fieldset>
            <fieldset><legend>Funding types</legend><div>{[["fully_funded","Fully funded"],["partially_funded","Partially funded"],["tuition_waiver","Tuition waiver"],["stipend","Stipend"],["self_funded","Self-funded"]].map(([value,label])=><label key={value}><input type="checkbox" checked={preferredFunding.includes(value)} onChange={e=>setPreferredFunding(rows=>e.target.checked?[...rows,value]:rows.filter(v=>v!==value))}/>{label}</label>)}</div></fieldset>
            <fieldset><legend>Work and study preferences</legend><div>{[["study","Study"],["work","Work"],["remote","Remote"],["hybrid","Hybrid"],["onsite","On-site"]].map(([value,label])=><label key={value}><input type="checkbox" checked={workStudyPreferences.includes(value)} onChange={e=>setWorkStudyPreferences(rows=>e.target.checked?[...rows,value]:rows.filter(v=>v!==value))}/>{label}</label>)}</div></fieldset>
          </div>
        </div>
        <div className="rahgo-profile-save"><span>Changes are saved to your private student profile.</span><button type="submit" disabled={busy}>{busy?<LoaderCircle size={15} className="rahgo-feed-spin"/>:"Save profile"}</button></div>
      </form></section>}

    {tab==="Settings"&&<section className="rahgo-user-data-card rahgo-settings-workspace">
      <div className="rahgo-user-section-heading"><Settings2 size={19}/><div><h2>Website settings</h2><p>Control how RAHGO behaves in this browser. Your name, email and education remain in their own Profile and Education sections.</p></div></div>
      <div className="rahgo-settings-group"><h3>Notifications and reminders</h3>
        <label><span><strong>Email updates</strong><small>Allow account and opportunity update emails when the service supports them.</small></span><input type="checkbox" checked={sitePreferences.emailUpdates} onChange={e=>updateSitePreference("emailUpdates",e.target.checked)}/></label>
        <label><span><strong>Deadline reminders</strong><small>Show reminders for deadlines and tracked applications.</small></span><input type="checkbox" checked={sitePreferences.deadlineReminders} onChange={e=>updateSitePreference("deadlineReminders",e.target.checked)}/></label>
        <label><span><strong>Weekly opportunity digest</strong><small>Preference only; scheduled email delivery is not enabled by this setting.</small></span><input type="checkbox" checked={sitePreferences.weeklyDigest} onChange={e=>updateSitePreference("weeklyDigest",e.target.checked)}/></label>
      </div>
      <div className="rahgo-settings-group"><h3>Display</h3>
        <label><span><strong>Reduce animations</strong><small>Use fewer motion effects for a calmer experience.</small></span><input type="checkbox" checked={sitePreferences.reduceMotion} onChange={e=>updateSitePreference("reduceMotion",e.target.checked)}/></label>
      </div>
      <p className="rahgo-settings-note">These website preferences are stored in this browser only. They do not change your personal profile or email delivery settings.</p>
      <div className="rahgo-settings-actions"><button type="button" onClick={()=>{const defaults={emailUpdates:true,deadlineReminders:true,weeklyDigest:false,reduceMotion:false};setSitePreferences(defaults);try{window.localStorage.setItem("rahgo-site-preferences",JSON.stringify(defaults));}catch{};document.documentElement.dataset.rahgoReducedMotion="false";}}>Reset website settings</button></div><div className="rahgo-settings-group"><h3>Privacy and account data</h3><p>Download a copy of your account profile, education history, saved opportunities, application records, reminders, alerts and document metadata.</p><button type="button" onClick={()=>void exportAccountData()} disabled={busy}>Download my account data (JSON)</button><p className="rahgo-settings-note">Private file contents are not included in this export. Account deletion is not yet self-service; contact RAHGO support so identity, ownership and retention checks can be completed before any deletion.</p></div>
    </section>}

    {tab==="Recommendations"&&<section className="rahgo-user-data-card rahgo-dashboard-explore">
      <div className="rahgo-user-section-heading"><Sparkles size={19}/><div><h2>Recommended for me</h2><p>These are preference-based matches from the published catalogue, ranked using your saved country, skills and study field. They are not AI-generated decisions or provider-confirmed eligibility results.</p></div></div>
      {busy?<p>Finding published opportunities…</p>:recommendedMatches.length===0?<div className="rahgo-dashboard-empty"><p>No open verified opportunities are available to recommend right now.</p><button type="button" onClick={()=>setTab("Explore")}>Search all opportunities</button></div>:<div className="rahgo-dashboard-opportunity-list">{recommendedMatches.slice(0,30).map(opportunity=><article className="rahgo-dashboard-opportunity-card" key={opportunity.id}><div><span className="rahgo-dashboard-kind">{statusLabel(opportunity.kind)}</span><small>{recommendationLabel(opportunity)} · preference-based, not eligibility confirmation</small><h3>{opportunity.title}</h3><p>{opportunity.provider_name||"Provider not specified"} · {opportunity.country_code||"Location not specified"}</p><small>Deadline: {deadline(opportunity.deadline)}</small><small>{opportunity.last_verified_at?"Verified: "+deadline(opportunity.last_verified_at):opportunity.last_checked_at?"Last checked: "+deadline(opportunity.last_checked_at):"Verification date not stated"}</small></div><button type="button" onClick={()=>{setSelectedOpportunity(opportunity);setTab("Explore");}}>View in Explore <ChevronRight size={14}/></button></article>)}</div>}
    </section>}

    {tab==="Career Services"&&<section className="rahgo-user-data-card rahgo-career-workspace">
      <div className="rahgo-user-section-heading"><BriefcaseBusiness size={19}/><div><h2>Career services</h2><p>Practical guidance to prepare for study and work opportunities.</p></div></div>
      <div className="rahgo-career-grid">
        <article><span>01</span><h3>Prepare your CV</h3><p>Keep your CV, certificates and supporting files in My Documents. Use a clear, current version for each application.</p><button type="button" onClick={()=>setTab("Documents")}>Open My Documents</button></article>
        <article><span>02</span><h3>Plan applications</h3><p>Track each opportunity, update its status and set a reminder before its deadline.</p><button type="button" onClick={()=>setTab("Applications")}>Open My Applications</button></article>
        <article><span>03</span><h3>Find career opportunities</h3><p>Search jobs, internships, research roles and fellowships from verified sources.</p><button type="button" onClick={()=>setTab("Explore")}>Explore opportunities</button></article>
      </div>
      <p className="rahgo-settings-note">One-to-one CV review and paid career services are not currently available for booking.</p>
    </section>}

    {tab==="Billing"&&<section className="rahgo-user-data-card rahgo-billing-workspace">
      <div className="rahgo-user-section-heading"><CreditCard size={19}/><div><h2>Billing and subscription</h2><p>See what is included in each student plan and the current payment status.</p></div></div>
      <div className="rahgo-current-plan"><div><span>FREE ACCESS AVAILABLE</span><h3>Free</h3><p>No paid subscription is connected to this account. Free discovery and official provider application links remain available without payment.</p></div><span className="rahgo-plan-status">Available now</span></div>
      <div className="rahgo-plan-grid">
        <article className="current"><span>AVAILABLE NOW</span><h3>Free</h3><strong>Rs. 0</strong><small>Always free</small><ul><li>Search published opportunities</li><li>Open official application links</li><li>Student account and basic profile</li><li>Save opportunities</li><li>Basic application tracker</li></ul><b>Current plan</b></article>
        <article><span>PLANNED · NOT FOR SALE</span><h3>RAHGO Plus</h3><strong>Rs. 499 <small>/ month proposed</small></strong><ul><li>Advanced opportunity filters</li><li>Personalized matching</li><li>Deadline reminders</li><li>Application readiness checklist</li><li>University comparison</li><li>Limited AI assistant access</li></ul><b>Checkout not enabled</b></article>
        <article><span>PLANNED · NOT FOR SALE</span><h3>RAHGO Ultra Plus</h3><strong>Rs. 999 <small>/ month proposed</small></strong><ul><li>Everything proposed in Plus</li><li>Higher AI assistant allowance</li><li>Advanced application planning</li><li>CV and motivation-letter feedback</li><li>Multiple CV versions</li><li>Application analytics and priority support</li></ul><b>Checkout not enabled</b></article>
      </div>
      <div className="rahgo-payment-status"><h3>Payment methods</h3><p>No payment gateway or active checkout is connected. No card, bank, JazzCash or Easypaisa payment option is currently available in RAHGO. You will not be charged from this page.</p></div>
    </section>}

    {tab==="Help"&&<section className="rahgo-user-data-card rahgo-help-workspace">
      <div className="rahgo-user-section-heading"><HelpCircle size={19}/><div><h2>Help and support</h2><p>Quick answers and direct ways to contact RAHGO.</p></div></div>
      <div className="rahgo-help-faq"><details><summary>How do I find an opportunity?</summary><p>Open Explore Opportunities, search by keyword or category, then open a listing to review its details and official application source.</p></details><details><summary>How do I save and track an opportunity?</summary><p>Use the listing details to add it to My Applications. Your saved items and application progress appear in their own dashboard sections.</p></details><details><summary>Where do I upload my CV and certificates?</summary><p>Open My Documents. Files are private to your account and are not shared automatically with providers.</p></details><details><summary>Where do I change account details?</summary><p>Use My Profile for personal and career information, My Education for qualifications, and Settings for website preferences.</p></details><details><summary>Can I upgrade or pay online now?</summary><p>No. Paid plans are proposals only; checkout and payment processing are not enabled.</p></details></div>
      <SupportContactPanel/>
    </section>}

    {tab==="Documents"&&<section className="rahgo-user-data-card">
      <div className="rahgo-user-section-heading"><FileText size={18}/><div><h2>Private documents</h2><p>Only your signed-in account can access these files. Downloads stay locked until malware scanning reports clean.</p></div></div>
      <div className="rahgo-user-document-upload">
        <p className="rahgo-document-upload-status">{documentUploadsEnabled?"Secure private uploads are enabled. Files remain private and downloads are available only after malware scanning reports clean.":"Existing documents remain private and can be managed below. New uploads are disabled until private storage, ClamAV malware scanning, Redis, the background worker and scheduler all pass live readiness checks."}</p>
        <label>Document type<select value={documentType} onChange={e=>setDocumentType(e.target.value)} disabled={busy||!documentUploadsEnabled}><option value="passport">Passport</option><option value="national_id">National ID</option><option value="cv">CV</option><option value="resume">Resume</option><option value="cover_letter">Cover letter</option><option value="motivation_letter">Motivation letter</option><option value="academic">Academic document</option><option value="certificate">Certificate</option><option value="language_test">Language certificate (IELTS / TOEFL / MOI)</option><option value="recommendation_letter">Recommendation letter</option><option value="experience_certificate">Experience certificate</option><option value="portfolio">Portfolio</option><option value="supporting_evidence">Supporting evidence</option><option value="other">Other</option></select></label>
        <label className="rahgo-user-document-file">Choose a document<input type="file" accept=".pdf,.docx,.txt,.png,.jpg,.jpeg,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain,image/png,image/jpeg" onChange={uploadDocument} disabled={busy||!documentUploadsEnabled}/></label>
        <small>When uploads are enabled, PDF, DOCX, TXT, PNG and JPEG files up to 20 MB are accepted after server-side content validation and malware scanning.</small>
      </div>
      {busy&&<p>Processing your request…</p>}
      {documents.length===0?<p>No documents uploaded.</p>:documents.map(document=><article className="rahgo-user-item" key={document.id}>
        <div><strong>{document.filename}</strong><small>{document.document_type.replaceAll("_"," ")} · {document.mime_type} · {(document.size_bytes/1024/1024).toFixed(2)} MB · {document.upload_status}</small><small>Uploaded: {new Date(document.uploaded_at).toLocaleString()}</small><small>Linked to: {document.application_id?(applications.find(item=>item.id===document.application_id)?.opportunity.title||"Application"):document.education_record_id?(educationRecords.find(record=>record.id===document.education_record_id)?.degree_title||"Education record"):"Not linked"}</small><span className={"rahgo-document-scan scan-"+document.scan_status}><ShieldCheck size={12}/>{document.scan_status.replaceAll("_"," ")}</span></div>
        <div className="rahgo-user-document-actions">{document.download_available?<button onClick={()=>void downloadDocument(document.id)} disabled={busy}><Download size={13}/> Download</button>:<span className="rahgo-document-wait">Scan: {document.scan_status}</span>}<button onClick={()=>void deleteDocument(document.id)} disabled={busy}><Trash2 size={13}/> Delete</button></div>
      </article>)}
    </section>}
    {tab==="Calendar"&&<section className="rahgo-user-data-card"><div className="rahgo-user-section-heading"><CalendarDays size={18}/><div><h2>Application calendar</h2><p>Your tracked application deadlines and reminders. Dates are taken from your saved application records.</p></div></div>{applications.length===0?<p>No application dates yet. Add an opportunity to your tracker to start planning.</p>:applications.map(item=><article className="rahgo-user-item" key={item.id}><div><strong>{item.opportunity.title}</strong><small>{item.opportunity.country_code||"Country not specified"} · Deadline: {deadline(item.personal_deadline||item.opportunity.deadline)}</small><Link href={"/opportunity/"+item.opportunity.slug}>View opportunity</Link></div><span>{statusLabel(item.status)}</span></article>)}</section>}
    {tab==="Notifications"&&<section className="rahgo-user-data-card"><div className="rahgo-user-section-heading"><BellRing size={18}/><div><h2>Notifications</h2><p>Account notices and opportunity updates.</p></div></div>{notifications.length===0?<p>You have no notifications.</p>:notifications.map(item=><article className={"rahgo-user-item "+(!item.read_at?"unread":"")} key={item.id}><div><strong>{item.title}</strong><small>{item.type.replaceAll("_"," ")} · {new Date(item.created_at).toLocaleString()}</small><p>{item.body}</p></div>{!item.read_at&&<button onClick={()=>void markNotificationRead(item.id)} disabled={busy}>Mark read</button>}</article>)}</section>}

    {tab==="Alerts"&&<section className="rahgo-user-data-card"><div className="rahgo-user-section-heading"><BellRing size={18}/><div><h2>Opportunity alerts</h2><p>Save keyword alerts for later matching. Email or push delivery is not guaranteed until scheduled processing and notification delivery are tested.</p></div></div><form className="rahgo-user-alert-form" onSubmit={createAlert}><input value={alertQuery} onChange={e=>setAlertQuery(e.target.value)} placeholder="e.g. fully funded cybersecurity scholarships"/><select value={alertFrequency} onChange={e=>setAlertFrequency(e.target.value)}><option value="instant">Instant</option><option value="daily">Daily</option><option value="weekly">Weekly</option></select><button disabled={busy}>Create alert</button></form>{alerts.length===0?<p>No alerts have been created.</p>:alerts.map(alert=><article className="rahgo-user-item" key={alert.id}><div><strong>{String(alert.query_payload.q||"Custom alert")}</strong><small>{alert.frequency} · {alert.is_active?"Active":"Paused"}</small></div><button type="button" onClick={()=>void toggleAlert(alert)} disabled={busy}>{alert.is_active?"Pause":"Resume"}</button><button type="button" onClick={()=>void deleteAlert(alert.id)} disabled={busy}>Delete</button></article>)}</section>}
  </main>
  </div>;
}

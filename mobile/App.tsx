import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator, Alert, KeyboardAvoidingView, Linking, Platform,
  Pressable, SafeAreaView, ScrollView, StyleSheet, Switch, Text, TextInput, View,
} from "react-native";
import * as DocumentPicker from "expo-document-picker";
import * as Notifications from "expo-notifications";
import * as Calendar from "expo-calendar/legacy";
import Constants from "expo-constants";
import { StatusBar } from "expo-status-bar";

import { api, ApiError, clearAccessToken, isApiConfigured, readAccessToken, saveAccessToken } from "./src/api";
import type { Application, DocumentRecord, NotificationRecord, Opportunity, SavedItem, User } from "./src/types";
import { addSavedItemToCache, cacheSavedItems, getSavedItemsOffline, removeSavedItemFromCache } from "./src/offline";

type Tab = "Home" | "Search" | "Saved" | "Applications" | "Documents" | "Notifications" | "Profile" | "Settings";
type PublicPage = { items: Opportunity[]; total: number; page: number; page_size: number };
type Profile = {
  nationality_code?: string | null;
  education_level?: string | null;
  institution_name?: string | null;
  graduation_year?: number | null;
  field_of_study?: string | null;
  experience_years?: number | null;
  skills?: string[];
  preferred_countries?: string[];
};
type PushRegistration = { registered: boolean };

const NAV: Tab[] = ["Home","Search","Saved","Applications","Documents","Notifications","Profile","Settings"];
const CATEGORY = [
  ["Scholarships","scholarships"],["Admissions","university-admissions"],["Universities","universities"],
  ["Pakistan jobs","pakistan-jobs"],["International jobs","international-jobs"],
  ["Pakistan internships","pakistan-internships"],["International internships","international-internships"],
  ["Remote jobs","remote-jobs"],["Remote internships","remote-internships"],
  ["Fellowships","fellowships"],["Grants","grants"],["Research","research"],
  ["Competitions","competitions"],["Conferences","conferences"],["Volunteering","volunteering"],
  ["Courses","courses"],["Exchange programmes","exchange-programmes"],
] as const;
const STATUSES = ["interested","planning_to_apply","preparing_documents","applied","under_review","interview","accepted","rejected","withdrawn"];

function friendlyDate(value?: string | null) {
  if(!value)return "No deadline published";
  const date=new Date(value);
  return Number.isNaN(date.getTime())?value:date.toLocaleString();
}
function displayAmount(value?: number|string|null,currency?:string|null) {
  return value===null||value===undefined?"Not stated":String(value)+(currency?" "+currency:"");
}

export default function App() {
  const configured=isApiConfigured();
  const [tab,setTab]=useState<Tab>("Home");
  const [user,setUser]=useState<User|null>(null);
  const [booting,setBooting]=useState(true);
  const [loading,setLoading]=useState(false);
  const [error,setError]=useState("");
  const [notice,setNotice]=useState("");
  const [loginMode,setLoginMode]=useState<"login"|"register"|"verify">("login");
  const [name,setName]=useState("");
  const [email,setEmail]=useState("");
  const [password,setPassword]=useState("");
  const [confirm,setConfirm]=useState("");
  const [verificationToken,setVerificationToken]=useState("");
  const [terms,setTerms]=useState(false);
  const [privacy,setPrivacy]=useState(false);
  const [country,setCountry]=useState("PK");
  const [language,setLanguage]=useState("en");

  const [opportunities,setOpportunities]=useState<Opportunity[]>([]);
  const [saved,setSaved]=useState<SavedItem[]>([]);
  const [applications,setApplications]=useState<Application[]>([]);
  const [documents,setDocuments]=useState<DocumentRecord[]>([]);
  const [notifications,setNotifications]=useState<NotificationRecord[]>([]);
  const [profile,setProfile]=useState<Profile|null>(null);
  const [query,setQuery]=useState("");
  const [kind,setKind]=useState("");
  const [selected,setSelected]=useState<Opportunity|null>(null);
  const [compareIds,setCompareIds]=useState<string[]>([]);
  const [comparison,setComparison]=useState<Record<string,unknown>[]|null>(null);
  const [profileEducation,setProfileEducation]=useState("");
  const [profileInstitution,setProfileInstitution]=useState("");
  const [profileYear,setProfileYear]=useState("");
  const [profileField,setProfileField]=useState("");
  const [profileSkills,setProfileSkills]=useState("");
  const [pushEnabled,setPushEnabled]=useState(false);

  const run=useCallback(async<T,>(operation:()=>Promise<T>)=>{
    setLoading(true);setError("");setNotice("");
    try{return await operation();}
    catch(reason){
      const message=reason instanceof Error?reason.message:"Something went wrong.";
      if(reason instanceof ApiError&&reason.status===401){
        await clearAccessToken();setUser(null);setSelected(null);
        setError("Your session has expired. Please sign in again.");
      }else setError(message);
      return null;
    }finally{setLoading(false);}
  },[]);

  const loadUser=useCallback(async()=>{
    const value=await api<User>("/api/v1/auth/me");
    setUser(value);
    return value;
  },[]);

  const loadPublic=useCallback(async(searchTerm="",selectedKind="")=>{
    const params=new URLSearchParams({page:"1",page_size:"30"});
    if(searchTerm.trim())params.set("q",searchTerm.trim());
    if(selectedKind)params.set("kind",selectedKind);
    try {
      const data=await api<PublicPage>("/api/v1/opportunities?"+params.toString(),{},false);
      setOpportunities(data.items||[]);
      return data.items||[];
    } catch (error) {
      const cached=await getSavedItemsOffline();
      if(cached.length){
        setOpportunities(cached.map(item=>item.opportunity));
        setNotice("Offline mode: showing saved opportunity information cached on this device.");
        return cached.map(item=>item.opportunity);
      }
      throw error;
    }
  },[]);

  const loadTab=useCallback(async(selectedTab:Tab)=>{
    if(selectedTab==="Home"||selectedTab==="Search"){
      await loadPublic(selectedTab==="Search"?query:"",selectedTab==="Search"?kind:"");
    }else if(selectedTab==="Saved"){
      try {
        const data=await api<{items:SavedItem[]}>("/api/v1/users/me/saved");
        setSaved(data.items||[]);
        await cacheSavedItems(data.items||[]);
      } catch (error) {
        const cached=await getSavedItemsOffline();
        if(!cached.length)throw error;
        setSaved(cached);
        setNotice("Offline mode: these are your last cached saved opportunities. Refresh when internet returns.");
      }
    }else if(selectedTab==="Applications"){
      const data=await api<Application[]>("/api/v1/applications");
      setApplications(data||[]);
    }else if(selectedTab==="Documents"){
      const data=await api<{items:DocumentRecord[]}>("/api/v1/documents");
      setDocuments(data.items||[]);
    }else if(selectedTab==="Notifications"){
      const data=await api<{items:NotificationRecord[]}>("/api/v1/notifications");
      setNotifications(data.items||[]);
    }else if(selectedTab==="Profile"){
      const data=await api<Profile|null>("/api/v1/users/me/profile");
      setProfile(data);
      setProfileEducation(data?.education_level||"");
      setProfileInstitution(data?.institution_name||"");
      setProfileYear(data?.graduation_year?String(data.graduation_year):"");
      setProfileField(data?.field_of_study||"");
      setProfileSkills((data?.skills||[]).join(", "));
    }
  },[kind,loadPublic,query]);

  useEffect(()=>{
    let active=true;
    (async()=>{
      if(!configured){if(active)setBooting(false);return;}
      try{
        const token=await readAccessToken();
        if(token){
          const me=await loadUser();
          if(active&&me)await loadPublic();
        }else if(active)await loadPublic();
      }catch{}
      finally{if(active)setBooting(false);}
    })();
    return()=>{active=false;};
  },[configured,loadPublic,loadUser]);

  useEffect(()=>{
    if(user)void run(()=>loadTab(tab));
  },[tab,user,loadTab,run]);

  const pushSetup=useCallback(async()=>{
    if(!user)return;
    if(Platform.OS==="android"){
      await Notifications.setNotificationChannelAsync("opportunity-updates",{
        name:"Opportunity updates",
        importance:Notifications.AndroidImportance.DEFAULT,
        vibrationPattern:[0,250,250,250],
        lightColor:"#1765C1",
      });
    }
    const current=await Notifications.getPermissionsAsync();
    let granted=current.status==="granted";
    if(!granted){const asked=await Notifications.requestPermissionsAsync();granted=asked.status==="granted";}
    if(!granted){setPushEnabled(false);setNotice("Push permission was not granted. You can still use in-app notifications.");return;}
    const projectId=process.env.EXPO_PUBLIC_EAS_PROJECT_ID || Constants.expoConfig?.extra?.eas?.projectId;
    if(!projectId){setNotice("Push notifications need an EAS project ID and a development build. In-app notifications remain available.");return;}
    const token=await Notifications.getExpoPushTokenAsync({projectId});
    await api<PushRegistration>("/api/v1/devices/push-token",{
      method:"POST",
      body:JSON.stringify({expo_push_token:token.data,platform:Platform.OS==="ios"?"ios":"android",device_id:Constants.deviceName||undefined}),
    });
    setPushEnabled(true);setNotice("This device is registered for RAHGO push notifications.");
  },[user]);

  useEffect(()=>{
    if(user)void pushSetup().catch(()=>setPushEnabled(false));
  },[user,pushSetup]);

  const signIn=async()=>{
    if(!email.trim()||!password){setError("Enter your email and password.");return;}
    const value=await run(()=>api<{access_token:string;user:User}>(
      "/api/v1/auth/mobile/login",
      {method:"POST",body:JSON.stringify({email:email.trim(),password})},
      false
    ));
    if(value){
      await saveAccessToken(value.access_token);
      setUser(value.user);setPassword("");setLoginMode("login");setNotice("Signed in successfully.");
      await loadPublic();
    }
  };

  const register=async()=>{
    if(!name.trim()||!email.trim()||!password||!confirm){setError("Complete all required fields.");return;}
    if(password!==confirm){setError("Password confirmation does not match.");return;}
    if(!terms||!privacy){setError("Accept the Terms and Privacy Policy to register.");return;}
    const result=await run(()=>api<{message:string}>("/api/v1/auth/register",{
      method:"POST",
      body:JSON.stringify({
        full_name:name,email:email.trim(),password,password_confirmation:confirm,
        terms_accepted:true,privacy_accepted:true,country_code:country,preferred_language:language,
      }),
    },false));
    if(result){setLoginMode("verify");setPassword("");setConfirm("");setNotice(result.message);}
  };

  const verifyEmail=async()=>{
    const result=await run(()=>api<{message:string}>("/api/v1/auth/verify-email",{
      method:"POST",body:JSON.stringify({token:verificationToken}),
    },false));
    if(result){setLoginMode("login");setNotice(result.message);}
  };

  const logout=async()=>{
    await run(()=>api("/api/v1/auth/mobile/logout",{method:"POST"}));
    await clearAccessToken();setUser(null);setSelected(null);setTab("Home");
  };

  const saveOpportunity=async(item:Opportunity)=>{
    const result=await run(()=>api<{saved:boolean}>("/api/v1/users/me/saved/"+item.id,{method:"POST"}));
    if(result){await addSavedItemToCache(item);setNotice("Opportunity saved to your account.");}
  };

  const trackOpportunity=async(item:Opportunity)=>{
    const result=await run(()=>api("/api/v1/applications",{
      method:"POST",body:JSON.stringify({opportunity_id:item.id,status:"interested"}),
    }));
    if(result)setNotice("Opportunity added to your application tracker.");
  };

  const unsaveOpportunity=async(item:Opportunity)=>{
    const result=await run(()=>api("/api/v1/users/me/saved/"+item.id,{method:"DELETE"}));
    if(result){
      await removeSavedItemFromCache(item.id);
      await loadTab("Saved");
      setNotice("Opportunity removed from your saved list.");
    }
  };

  const updateApplication=async(item:Application,nextStatus:string)=>{
    const result=await run(()=>api("/api/v1/applications/"+item.id,{
      method:"PATCH",body:JSON.stringify({status:nextStatus}),
    }));
    if(result)await loadTab("Applications");
  };

  const saveProfile=async()=>{
    const result=await run(()=>api("/api/v1/users/me/profile",{
      method:"PATCH",
      body:JSON.stringify({
        education_level:profileEducation||null,
        institution_name:profileInstitution||null,
        graduation_year:profileYear?Number(profileYear):null,
        field_of_study:profileField||null,
        skills:profileSkills.split(",").map(value=>value.trim()).filter(Boolean),
        country_code:user?.country_code||country,
        preferred_language:user?.preferred_language||language,
      }),
    }));
    if(result)setNotice("Profile saved.");
  };

  const uploadDocument=async()=>{
    const picked=await DocumentPicker.getDocumentAsync({
      type:["application/pdf","application/vnd.openxmlformats-officedocument.wordprocessingml.document","text/plain","image/png","image/jpeg"],
      copyToCacheDirectory:true,
      multiple:false,
    });
    if(picked.canceled||!picked.assets?.length)return;
    const file=picked.assets[0];
    const mime=file.mimeType||"application/octet-stream";
    const upload=await run(async()=>{
      const signed=await api<{document:DocumentRecord;upload_url:string;upload_headers:Record<string,string>;complete_endpoint:string}>(
        "/api/v1/documents/upload-url",
        {method:"POST",body:JSON.stringify({
          filename:file.name,mime_type:mime,file_size_bytes:file.size||0,document_type:"other",
        })},
      );
      const body=await fetch(file.uri).then(response=>response.blob());
      const response=await fetch(signed.upload_url,{
        method:"PUT",headers:signed.upload_headers,body,
      });
      if(!response.ok)throw new Error("Private storage rejected the document upload.");
      await api(signed.complete_endpoint,{method:"POST"});
      return signed;
    });
    if(upload){setNotice("Document uploaded. It will be downloadable after malware scanning marks it clean.");await loadTab("Documents");}
  };

  const downloadDocument=async(item:DocumentRecord)=>{
    const result=await run(()=>api<{download_url:string}>("/api/v1/documents/"+item.id+"/download"));
    if(result)await Linking.openURL(result.download_url);
  };

  const deleteDocument=async(item:DocumentRecord)=>{
    Alert.alert("Delete document","Permanently delete "+item.filename+"?",[
      {text:"Cancel",style:"cancel"},
      {text:"Delete",style:"destructive",onPress:async()=>{
        const value=await run(()=>api("/api/v1/documents/"+item.id,{method:"DELETE"}));
        if(value)await loadTab("Documents");
      }},
    ]);
  };

  const compareSelected=async()=>{
    if(compareIds.length<2){setError("Select at least two listings to compare.");return;}
    const query=compareIds.slice(0,3).map(id=>"ids="+encodeURIComponent(id)).join("&");
    const result=await run(()=>api<{items:Record<string,unknown>[]}>("/api/v1/compare?"+query,{},false));
    if(result){setComparison(result.items);setNotice("Comparison loaded.");}
  };
  
  const addCalendarEvent=async(item:Application)=>{
    const due=item.personal_deadline||item.opportunity.deadline;
    if(!due){setError("This opportunity has no published deadline.");return;}
    const permission=await Calendar.requestCalendarPermissionsAsync();
    if(permission.status!=="granted"){setError("Calendar permission was not granted.");return;}
    const calendar=await Calendar.getDefaultCalendarAsync();
    if(!calendar){setError("No default calendar is available on this device.");return;}
    const start=new Date(due);
    const end=new Date(start.getTime()+30*60*1000);
    const eventId=await Calendar.createEventAsync(calendar.id,{
      title:"RAHGO deadline: "+item.opportunity.title,
      startDate:start,
      endDate:end,
      notes:"Open RAHGO to review the official application instructions. RAHGO does not submit applications.",
      timeZone:undefined,
    });
    setNotice("Deadline added to your device calendar ("+eventId+").");
  };

  const markRead=async(item:NotificationRecord)=>{
    await run(()=>api("/api/v1/notifications/"+item.id+"/read",{method:"POST"}));
    await loadTab("Notifications");
  };

  const openOfficial=(url?:string|null)=>{
    if(url)void Linking.openURL(url).catch(()=>setError("Could not open the provider link."));
  };

  const card=(item:Opportunity)=>(
    <View style={styles.card} key={item.id}>
      <View style={styles.cardTop}>
        <Text style={styles.pill}>{(item.subcategory||item.kind).toUpperCase()}</Text>
        <Text style={styles.verify}>{item.verification_status==="verified"?"EVIDENCE CHECKED":"SOURCE REVIEW"}</Text>
      </View>
      <Text style={styles.cardTitle}>{item.title}</Text>
      <Text style={styles.muted}>{item.provider_name||"Provider not stated"} · {[item.city,item.country_code].filter(Boolean).join(", ")||"Location not stated"}</Text>
      {item.degree_level?<Text style={styles.bodyText}>{item.degree_level} · {item.funding_type||"Funding not stated"}</Text>:null}
      {item.description?<Text style={styles.bodyText}>{item.description.slice(0,170)}{item.description.length>170?"…":""}</Text>:null}
      <Text style={styles.deadline}>Deadline: {friendlyDate(item.deadline)}</Text>
      <View style={styles.actions}>
        {user?<Pressable style={styles.smallButton} onPress={()=>void saveOpportunity(item)}><Text style={styles.smallButtonText}>Save</Text></Pressable>:null}
        {user?<Pressable style={styles.smallButton} onPress={()=>void trackOpportunity(item)}><Text style={styles.smallButtonText}>Track</Text></Pressable>:null}
        <Pressable style={styles.smallButton} onPress={()=>setSelected(item)}><Text style={styles.smallButtonText}>Details</Text></Pressable>
        <Pressable style={styles.smallButton} onPress={()=>openOfficial(item.official_url)}><Text style={styles.smallButtonText}>Official site</Text></Pressable>
        <Pressable style={styles.compareButton} onPress={()=>setCompareIds(current=>current.includes(item.id)?current.filter(id=>id!==item.id):current.length<3?[...current,item.id]:current)}><Text style={styles.compareButtonText}>{compareIds.includes(item.id)?"Selected":"Compare"}</Text></Pressable>
      </View>
    </View>
  );

  const topHeader=(
    <View style={styles.header}>
      <View>
        <Text style={styles.brand}>RAHGO</Text>
        <Text style={styles.tagline}>One Search. A World of Opportunities.</Text>
      </View>
      {user?<Pressable onPress={()=>void logout()} style={styles.headerButton}><Text style={styles.headerButtonText}>Sign out</Text></Pressable>:<Pressable onPress={()=>setLoginMode("login")} style={styles.headerButton}><Text style={styles.headerButtonText}>Sign in</Text></Pressable>}
    </View>
  );

  const renderAuth=()=>(
    <KeyboardAvoidingView behavior={Platform.OS==="ios"?"padding":undefined} style={styles.authWrap}>
      <View style={styles.authCard}>
        <Text style={styles.heading}>{loginMode==="login"?"Welcome back":loginMode==="register"?"Create an account":"Verify your email"}</Text>
        <Text style={styles.muted}>Access your saved opportunities and application workspace.</Text>
        {!configured?<Text style={styles.warning}>The RAHGO API URL is not configured. The app cannot send account details yet.</Text>:null}
        {error?<Text style={styles.error}>{error}</Text>:null}
        {notice?<Text style={styles.success}>{notice}</Text>:null}
        {loginMode==="register"?<>
          <Field label="Full name" value={name} onChangeText={setName}/>
          <Field label="Email" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none"/>
          <Field label="Password (minimum 12 characters)" value={password} onChangeText={setPassword} secureTextEntry/>
          <Field label="Confirm password" value={confirm} onChangeText={setConfirm} secureTextEntry/>
          <Field label="Country code" value={country} onChangeText={setCountry} autoCapitalize="characters"/>
          <Field label="Language code (en, ur, ar…)" value={language} onChangeText={setLanguage} autoCapitalize="none"/>
          <View style={styles.switchRow}><Switch value={terms} onValueChange={setTerms}/><Text style={styles.bodyText}>I accept the Terms</Text></View>
          <View style={styles.switchRow}><Switch value={privacy} onValueChange={setPrivacy}/><Text style={styles.bodyText}>I accept the Privacy Policy</Text></View>
          <PrimaryButton title="Create account" onPress={()=>void register()} disabled={!configured||loading}/>
          <Pressable onPress={()=>setLoginMode("login")}><Text style={styles.link}>Already registered? Sign in</Text></Pressable>
        </>:loginMode==="verify"?<>
          <Field label="Verification token from your email" value={verificationToken} onChangeText={setVerificationToken}/>
          <PrimaryButton title="Verify email" onPress={()=>void verifyEmail()} disabled={!configured||loading}/>
          <Pressable onPress={()=>setLoginMode("login")}><Text style={styles.link}>Back to sign in</Text></Pressable>
        </>:<>
          <Field label="Email" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none"/>
          <Field label="Password" value={password} onChangeText={setPassword} secureTextEntry/>
          <PrimaryButton title="Sign in" onPress={()=>void signIn()} disabled={!configured||loading}/>
          <Pressable onPress={()=>setLoginMode("register")}><Text style={styles.link}>Create a RAHGO account</Text></Pressable>
        </>}
      </View>
    </KeyboardAvoidingView>
  );

  const renderTab=()=>{
    if(tab==="Home")return <>
      <View style={styles.hero}><Text style={styles.heroEyebrow}>GLOBAL OPPORTUNITY DISCOVERY</Text><Text style={styles.heroTitle}>Find the next opportunity that moves you forward.</Text><Text style={styles.heroText}>Scholarships, admissions, jobs, internships and fellowships from official sources.</Text><PrimaryButton title="Explore opportunities" onPress={()=>setTab("Search")}/></View>
      <SectionTitle title="Browse categories"/>
      <View style={styles.categoryGrid}>{CATEGORY.slice(0,12).map(([label,key])=><Pressable key={key} style={styles.categoryChip} onPress={()=>{setKind(key==="scholarships"?"scholarship":key==="university-admissions"?"admission":key.replaceAll("-","_"));setTab("Search");}}><Text style={styles.categoryText}>{label}</Text></Pressable>)}</View>
      <SectionTitle title="Latest published opportunities" right="View all" onRight={()=>setTab("Search")}/>
      {opportunities.slice(0,6).map(card)}
    </>;
    if(tab==="Search")return <>
      <SectionTitle title="Explore opportunities"/>
      <Field label="Search keyword" value={query} onChangeText={setQuery}/>
      <Field label="Category kind (scholarship, job, internship…)" value={kind} onChangeText={setKind}/>
      <PrimaryButton title="Search" onPress={()=>void run(()=>loadPublic(query,kind))}/>
      {opportunities.map(card)}
      <PrimaryButton title={"Compare selected ("+compareIds.length+")"} onPress={()=>void compareSelected()} disabled={compareIds.length<2}/>
      {comparison?.map((row,index)=><View style={styles.card} key={String(row.id||index)}><Text style={styles.cardTitle}>{String(row.title||"Opportunity")}</Text><Text style={styles.bodyText}>{JSON.stringify(row,null,2)}</Text></View>)}
    </>;
    if(tab==="Saved")return <><SectionTitle title="Saved opportunities"/>{saved.length?saved.map(item=>card(item.opportunity)):<Empty text="No saved opportunities yet."/>}</>;
    if(tab==="Applications")return <><SectionTitle title="Application tracker"/>{applications.length?applications.map(item=><View style={styles.card} key={item.id}><Text style={styles.cardTitle}>{item.opportunity.title}</Text><Text style={styles.muted}>{item.opportunity.kind} · Deadline {friendlyDate(item.personal_deadline||item.opportunity.deadline)}</Text><Field label="Application status" value={item.status} onChangeText={next=>void updateApplication(item,next)} autoCapitalize="none"/><View style={styles.actions}><Pressable style={styles.smallButton} onPress={()=>void addCalendarEvent(item)}><Text style={styles.smallButtonText}>Add deadline to calendar</Text></Pressable><Pressable style={styles.smallButton} onPress={()=>openOfficial(item.opportunity.official_url)}><Text style={styles.smallButtonText}>Official application</Text></Pressable></View></View>):<Empty text="No applications tracked yet."/ >}</>;
    if(tab==="Documents")return <>
      <SectionTitle title="Private documents"/>
      <Text style={styles.muted}>PDF, DOCX, TXT, PNG or JPEG · Maximum 20 MB. Files remain unavailable until malware scanning reports clean.</Text>
      <PrimaryButton title="Choose and upload a document" onPress={()=>void uploadDocument()} disabled={loading}/>
      {documents.map(item=><View style={styles.card} key={item.id}><Text style={styles.cardTitle}>{item.filename}</Text><Text style={styles.muted}>{item.document_type} · {Math.round(item.size_bytes/1024)} KB · {item.scan_status}</Text><View style={styles.actions}>{item.download_available?<Pressable style={styles.smallButton} onPress={()=>void downloadDocument(item)}><Text style={styles.smallButtonText}>Download</Text></Pressable>:<Text style={styles.verify}>Scan pending / blocked</Text>}<Pressable style={styles.smallButton} onPress={()=>void deleteDocument(item)}><Text style={styles.smallButtonText}>Delete</Text></Pressable></View></View>)}
    </>;
    if(tab==="Notifications")return <><SectionTitle title="Notifications"/>{notifications.length?notifications.map(item=><View style={styles.card} key={item.id}><Text style={styles.cardTitle}>{item.title}</Text><Text style={styles.bodyText}>{item.body}</Text><Text style={styles.muted}>{friendlyDate(item.created_at)}</Text>{!item.read_at?<Pressable style={styles.smallButton} onPress={()=>void markRead(item)}><Text style={styles.smallButtonText}>Mark as read</Text></Pressable>:<Text style={styles.verify}>Read</Text>}</View>):<Empty text="No notifications yet."/>}</>;
    if(tab==="Profile")return <>
      <SectionTitle title="Profile and preferences"/>
      <Text style={styles.muted}>{user?.full_name} · {user?.email}</Text>
      <Field label="Education level" value={profileEducation} onChangeText={setProfileEducation}/>
      <Field label="Institution" value={profileInstitution} onChangeText={setProfileInstitution}/>
      <Field label="Graduation year" value={profileYear} onChangeText={setProfileYear} keyboardType="numeric"/>
      <Field label="Field of study" value={profileField} onChangeText={setProfileField}/>
      <Field label="Skills (comma separated)" value={profileSkills} onChangeText={setProfileSkills}/>
      <PrimaryButton title="Save profile" onPress={()=>void saveProfile()}/>
    </>;
    return <>
      <SectionTitle title="Settings"/>
      <View style={styles.card}><Text style={styles.cardTitle}>Push notifications</Text><Text style={styles.bodyText}>{pushEnabled?"This device is registered for push notifications.":"Push notifications need permission and an EAS development build with project credentials."}</Text><Pressable style={styles.smallButton} onPress={()=>void pushSetup()}><Text style={styles.smallButtonText}>Configure notifications</Text></Pressable></View>
      <View style={styles.card}><Text style={styles.cardTitle}>Organization portal</Text><Text style={styles.bodyText}>Organization submission and listing management will use the verified organization API. Organization billing and team roles are not yet available in mobile.</Text><PrimaryButton title="Open organization website" onPress={()=>void Linking.openURL("https://rahgo.vercel.app/organizations")}/></View>
      <View style={styles.card}><Text style={styles.cardTitle}>Language</Text><Text style={styles.bodyText}>English, Urdu and Arabic direction-aware language preferences are stored in your profile. Full translated mobile strings are still being implemented.</Text></View>
    </>;
  };

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar style="dark"/>
      {topHeader}
      {error?<Pressable onPress={()=>setError("")} style={styles.errorBanner}><Text style={styles.error}>{error}</Text></Pressable>:null}
      {notice?<Pressable onPress={()=>setNotice("")} style={styles.noticeBanner}><Text style={styles.success}>{notice}</Text></Pressable>:null}
      {loading?<View style={styles.loading}><ActivityIndicator color="#1765C1"/><Text style={styles.muted}>Connecting to RAHGO…</Text></View>:null}
      {!user?renderAuth():<>
        <View style={styles.greeting}><Text style={styles.greetingTitle}>Hello, {user.full_name.split(" ")[0]}</Text><Text style={styles.muted}>One search. A world of opportunities.</Text></View>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">{renderTab()}</ScrollView>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.bottomNav}>
          {NAV.map(value=><Pressable key={value} style={[styles.navItem,tab===value&&styles.navActive]} onPress={()=>{setTab(value);setSelected(null);setComparison(null);}}><Text style={[styles.navText,tab===value&&styles.navTextActive]}>{value}</Text></Pressable>)}
        </ScrollView>
        {selected?<View style={styles.modal}><ScrollView><Pressable onPress={()=>setSelected(null)}><Text style={styles.link}>← Close details</Text></Pressable><Text style={styles.cardTitle}>{selected.title}</Text><Text style={styles.muted}>{selected.provider_name||"Provider not stated"} · {selected.kind}</Text><Text style={styles.bodyText}>{selected.description||"No description provided."}</Text><Text style={styles.bodyText}>Funding: {selected.funding_type||"Not stated"}</Text><Text style={styles.bodyText}>Stipend: {displayAmount(selected.stipend_amount,selected.stipend_currency)}</Text><Text style={styles.bodyText}>Application fee: {selected.application_fee_status||"unknown"} · {displayAmount(selected.application_fee_amount,selected.application_fee_currency)}</Text><Text style={styles.bodyText}>Deadline: {friendlyDate(selected.deadline)}</Text><Text style={styles.verify}>Verification: {selected.verification_status}</Text><View style={styles.actions}><Pressable style={styles.smallButton} onPress={()=>void saveOpportunity(selected)}><Text style={styles.smallButtonText}>Save</Text></Pressable><Pressable style={styles.smallButton} onPress={()=>void trackOpportunity(selected)}><Text style={styles.smallButtonText}>Track application</Text></Pressable><Pressable style={styles.smallButton} onPress={()=>openOfficial(selected.official_url)}><Text style={styles.smallButtonText}>Official source</Text></Pressable></View></ScrollView></View>:null}
      </>}
    </SafeAreaView>
  );
}

function Field(props: {label:string;value:string;onChangeText:(value:string)=>void;secureTextEntry?:boolean;keyboardType?:"default"|"email-address"|"numeric";autoCapitalize?:"none"|"sentences"|"words"|"characters"}) {
  return <View style={styles.field}><Text style={styles.fieldLabel}>{props.label}</Text><TextInput style={styles.input} value={props.value} onChangeText={props.onChangeText} secureTextEntry={props.secureTextEntry} keyboardType={props.keyboardType||"default"} autoCapitalize={props.autoCapitalize||"sentences"} placeholder={props.label}/></View>;
}
function PrimaryButton({title,onPress,disabled=false}:{title:string;onPress:()=>void;disabled?:boolean}) {
  return <Pressable onPress={onPress} disabled={disabled} style={[styles.primary,disabled&&styles.disabled]}><Text style={styles.primaryText}>{title}</Text></Pressable>;
}
function SectionTitle({title,right,onRight}:{title:string;right?:string;onRight?:()=>void}) {
  return <View style={styles.sectionHead}><Text style={styles.sectionTitle}>{title}</Text>{right&&onRight?<Pressable onPress={onRight}><Text style={styles.link}>{right}</Text></Pressable>:null}</View>;
}
function Empty({text}:{text:string}) {
  return <View style={styles.empty}><Text style={styles.muted}>{text}</Text></View>;
}

const styles=StyleSheet.create({
  safe:{flex:1,backgroundColor:"#F4F7FB"},
  header:{paddingHorizontal:18,paddingTop:10,paddingBottom:12,backgroundColor:"#FFFFFF",borderBottomWidth:1,borderBottomColor:"#E5ECF4",flexDirection:"row",justifyContent:"space-between",alignItems:"center"},
  brand:{fontSize:22,fontWeight:"900",color:"#15375F",letterSpacing:2},
  tagline:{fontSize:9,color:"#8495AA",marginTop:2},
  headerButton:{paddingVertical:8,paddingHorizontal:12,borderRadius:10,backgroundColor:"#EFF5FD"},
  headerButtonText:{fontSize:10,color:"#205FAE",fontWeight:"800"},
  greeting:{paddingHorizontal:18,paddingTop:14,paddingBottom:4},
  greetingTitle:{fontSize:18,fontWeight:"900",color:"#17385F"},
  content:{padding:15,paddingBottom:35,gap:12},
  hero:{padding:20,backgroundColor:"#14395F",borderRadius:18,gap:10},
  heroEyebrow:{color:"#68D5C6",fontSize:8,fontWeight:"900",letterSpacing:1.5},
  heroTitle:{color:"#FFFFFF",fontSize:23,fontWeight:"900",lineHeight:29},
  heroText:{color:"#D0DEED",fontSize:11,lineHeight:18},
  sectionHead:{flexDirection:"row",justifyContent:"space-between",alignItems:"center",marginTop:7,marginBottom:4},
  sectionTitle:{fontSize:15,fontWeight:"900",color:"#1C3E68"},
  categoryGrid:{flexDirection:"row",flexWrap:"wrap",gap:7},
  categoryChip:{paddingVertical:9,paddingHorizontal:10,borderRadius:11,backgroundColor:"#E9F1FB",borderWidth:1,borderColor:"#D9E6F4"},
  categoryText:{fontSize:9,fontWeight:"800",color:"#315B86"},
  card:{padding:15,backgroundColor:"#FFFFFF",borderWidth:1,borderColor:"#E2EAF3",borderRadius:14,gap:8,marginBottom:10},
  cardTop:{flexDirection:"row",justifyContent:"space-between",alignItems:"center",gap:8},
  pill:{fontSize:8,fontWeight:"900",color:"#168B8B",letterSpacing:1},
  verify:{fontSize:8,fontWeight:"900",color:"#34835B"},
  cardTitle:{fontSize:14,fontWeight:"900",lineHeight:20,color:"#193B66"},
  muted:{fontSize:9,lineHeight:15,color:"#7B8FA8"},
  bodyText:{fontSize:10,lineHeight:17,color:"#526C89"},
  deadline:{fontSize:9,fontWeight:"800",color:"#7D653B"},
  actions:{flexDirection:"row",flexWrap:"wrap",gap:6,marginTop:4},
  smallButton:{paddingVertical:7,paddingHorizontal:9,borderRadius:8,backgroundColor:"#EDF4FC"},
  smallButtonText:{fontSize:8,fontWeight:"800",color:"#1F5EA8"},
  compareButton:{paddingVertical:7,paddingHorizontal:9,borderRadius:8,backgroundColor:"#E8F8F4"},
  compareButtonText:{fontSize:8,fontWeight:"800",color:"#177E6F"},
  primary:{paddingVertical:12,paddingHorizontal:14,borderRadius:10,backgroundColor:"#1765C1",alignItems:"center",marginTop:5},
  primaryText:{fontSize:10,fontWeight:"900",color:"#FFFFFF"},
  disabled:{opacity:.45},
  bottomNav:{paddingHorizontal:9,paddingVertical:9,gap:6,backgroundColor:"#FFFFFF",borderTopWidth:1,borderTopColor:"#E3EBF4"},
  navItem:{paddingVertical:9,paddingHorizontal:11,borderRadius:10,backgroundColor:"#F6F8FB"},
  navActive:{backgroundColor:"#E9F2FE"},
  navText:{fontSize:8,fontWeight:"800",color:"#8192A7"},
  navTextActive:{color:"#185EB2"},
  authWrap:{flex:1,justifyContent:"center",padding:18},
  authCard:{padding:20,borderRadius:18,backgroundColor:"#FFFFFF",borderWidth:1,borderColor:"#E1E9F2",gap:12},
  heading:{fontSize:22,fontWeight:"900",color:"#193B66"},
  field:{gap:5,marginTop:5},
  fieldLabel:{fontSize:9,fontWeight:"800",color:"#6F839C"},
  input:{minHeight:42,paddingHorizontal:11,borderWidth:1,borderColor:"#DDE6F0",borderRadius:9,backgroundColor:"#FBFDFF",fontSize:11,color:"#264568"},
  link:{fontSize:9,fontWeight:"900",color:"#1B62B8"},
  switchRow:{flexDirection:"row",alignItems:"center",gap:7},
  warning:{fontSize:10,color:"#986C2A",backgroundColor:"#FFF8E9",padding:10,borderRadius:8},
  error:{fontSize:10,color:"#A3463A",lineHeight:16},
  success:{fontSize:10,color:"#28754F",lineHeight:16},
  errorBanner:{paddingHorizontal:16,paddingVertical:7,backgroundColor:"#FFF1EE"},
  noticeBanner:{paddingHorizontal:16,paddingVertical:7,backgroundColor:"#EDF9F2"},
  loading:{paddingVertical:8,flexDirection:"row",gap:8,justifyContent:"center",alignItems:"center"},
  empty:{padding:22,alignItems:"center",backgroundColor:"#FFFFFF",borderRadius:12},
  modal:{position:"absolute",left:8,right:8,top:95,bottom:80,padding:16,borderRadius:16,borderWidth:1,borderColor:"#D8E4F2",backgroundColor:"#FFFFFF",elevation:10},
});

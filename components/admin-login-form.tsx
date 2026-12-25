"use client";

import { fetchWithNetworkDiagnostics } from "@/lib/rahgo-network";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { LockKeyhole, ShieldCheck, CircleAlert, LoaderCircle } from "lucide-react";

type ApiHealth = {
  status?: string;
  reason?: string;
  database_configured?: boolean;
  database_connected?: boolean;
  schema_ready?: boolean;
  missing_table_count?: number;
};

export function AdminLoginForm() {
  const router = useRouter();
  const apiBase = (process.env.NEXT_PUBLIC_RAHGO_API_URL || "").replace(/\/$/, "");
  const [email,setEmail]=useState("");
  const [password,setPassword]=useState("");
  const [totp,setTotp]=useState("");
  const [needsTotp,setNeedsTotp]=useState(false);
  const [error,setError]=useState("");
  const [loading,setLoading]=useState(false);

  const submit=async(event:FormEvent<HTMLFormElement>)=>{
    event.preventDefault();
    setError("");
    if(!apiBase){
      setError("The RAHGO API address is not configured. No credentials were sent.");
      return;
    }
    setLoading(true);
    try{
      // Check API readiness before transmitting administrator credentials.
      let healthResponse: Response;
      try {
        healthResponse = await fetchWithNetworkDiagnostics(apiBase+"/api/v1/health", {
          method:"GET",
          headers:{"Accept":"application/json"},
          cache:"no-store",
        });
      } catch (networkError) {
        const detail = networkError instanceof Error ? networkError.message : "The API request failed.";
        throw new Error(detail + " No login credentials were sent. Please restore the backend API before signing in.");
      }

      const health = await healthResponse.json().catch(()=>({})) as ApiHealth;
      if(!healthResponse.ok){
        throw new Error("The RAHGO API returned HTTP "+healthResponse.status+" during its health check. No login credentials were sent.");
      }
      if(health.status !== "healthy"){
        const reason = typeof health.reason === "string" && health.reason.trim()
          ? health.reason.trim()
          : "The backend has not passed its readiness checks.";
        throw new Error("RAHGO administration is temporarily unavailable: "+reason+" No login credentials were sent.");
      }

      const response=await fetchWithNetworkDiagnostics(apiBase+"/api/v1/admin/auth/login",{
        method:"POST",credentials:"include",
        headers:{"Content-Type":"application/json","Accept":"application/json"},
        body:JSON.stringify({email,password,...(totp?{totp_code:totp}:{})})
      });
      const data=await response.json().catch(()=>({}));
      if(!response.ok){
        const message=typeof data.detail==="string"?data.detail:"Administrator login failed (HTTP "+response.status+").";
        if(message.toLowerCase().includes("mfa")||message.toLowerCase().includes("authenticator"))setNeedsTotp(true);
        throw new Error(message);
      }
      router.replace("/admin");router.refresh();
    }catch(reason){
      setError(reason instanceof Error?reason.message:"The administrator sign-in request failed. No credentials were sent if the API readiness check did not pass.");
    }
    finally{setLoading(false);}
  };

  return <div className="rahgo-admin-login">
    <div className="rahgo-admin-login-badge"><ShieldCheck size={22}/></div>
    <div><span className="rahgo-admin-overline">RESTRICTED CONSOLE</span><h1>RAHGO Administration</h1><p>Sign in with an administrator account. Public user accounts cannot access this console.</p></div>
    {!apiBase&&<div className="rahgo-admin-config-warning"><CircleAlert size={17}/><span>Administrator API is not connected. The sign-in form is disabled and will not collect credentials.</span></div>}
    {error&&<div className="rahgo-admin-error" role="alert"><CircleAlert size={16}/>{error}</div>}
    <form onSubmit={submit}>
      <label>Email address<input type="email" value={email} onChange={e=>setEmail(e.target.value)} required autoComplete="username" disabled={!apiBase||loading}/></label>
      <label>Password<input type="password" value={password} onChange={e=>setPassword(e.target.value)} required autoComplete="current-password" disabled={!apiBase||loading}/></label>
      {needsTotp&&<label>Authenticator code<input inputMode="numeric" autoComplete="one-time-code" maxLength={8} value={totp} onChange={e=>setTotp(e.target.value.replace(/\D/g,""))} required disabled={!apiBase||loading} placeholder="6-digit code"/></label>}
      <button type="submit" disabled={!apiBase||loading}>{loading?<><LoaderCircle className="rahgo-admin-spin" size={16}/> Checking API…</>:<><LockKeyhole size={16}/> Administrator sign in</>}</button>
    </form>
    <div className="rahgo-admin-login-links"><a href="/admin/forgot-password">Forgot administrator password?</a><span aria-hidden="true"> · </span><a href="/admin/setup">First-time Super Admin setup</a></div><small>Separate admin session · HttpOnly cookie · MFA required for sensitive controls</small>
  </div>;
}

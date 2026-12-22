"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { LockKeyhole, ShieldCheck, CircleAlert, LoaderCircle } from "lucide-react";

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
    event.preventDefault();setError("");
    if(!apiBase){setError("The RAHGO API is not deployed or NEXT_PUBLIC_RAHGO_API_URL is not configured. No credentials were sent.");return;}
    setLoading(true);
    try{
      const response=await fetch(apiBase+"/api/v1/admin/auth/login",{
        method:"POST",credentials:"include",
        headers:{"Content-Type":"application/json","Accept":"application/json"},
        body:JSON.stringify({email,password,...(totp?{totp_code:totp}:{})})
      });
      const data=await response.json().catch(()=>({}));
      if(!response.ok){
        const message=typeof data.detail==="string"?data.detail:"Administrator login failed.";
        if(message.toLowerCase().includes("mfa")||message.toLowerCase().includes("authenticator"))setNeedsTotp(true);
        throw new Error(message);
      }
      router.replace("/admin");router.refresh();
    }catch(reason){setError(reason instanceof Error?reason.message:"Network error.");}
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
      <button type="submit" disabled={!apiBase||loading}>{loading?<><LoaderCircle className="rahgo-admin-spin" size={16}/> Signing in…</>:<><LockKeyhole size={16}/> Administrator sign in</>}</button>
    </form>
    <small>Separate admin session · HttpOnly cookie · MFA required for sensitive controls</small>
  </div>;
}

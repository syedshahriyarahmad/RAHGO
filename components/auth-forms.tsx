"use client";

import { fetchWithNetworkDiagnostics } from "@/lib/rahgo-network";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, CircleAlert, LoaderCircle, MailCheck, ShieldCheck } from "lucide-react";
import { launchLanguages, studyDestinations } from "@/config/platform-catalog";

type AuthMode = "register" | "login" | "forgot-password" | "verify-email" | "reset-password";

export function AuthForms({ mode, redirectTo = "/dashboard" }: { mode: AuthMode; verificationToken?: string; redirectTo?: string }) {
  const router = useRouter();
  const apiBase = (process.env.NEXT_PUBLIC_RAHGO_API_URL || "").replace(/\/$/, "");
  const configured = Boolean(apiBase);
  const [firstName,setFirstName]=useState("");
  const [lastName,setLastName]=useState("");
  const [email,setEmail]=useState("");
  const [password,setPassword]=useState("");
  const [confirmation,setConfirmation]=useState("");
  const [country,setCountry]=useState("");
  const [language,setLanguage]=useState("en");
  const [terms,setTerms]=useState(false);
  const [privacy,setPrivacy]=useState(false);
  const [verificationCode,setVerificationCode]=useState("");
  const [returnTo,setReturnTo]=useState(redirectTo);
  const [verificationRequested,setVerificationRequested]=useState(false);
  const [loading,setLoading]=useState(false);
  const [message,setMessage]=useState("");
  const [error,setError]=useState("");

  useEffect(()=>{
    const params=new URLSearchParams(window.location.search);
    const address=params.get("email");
    if(address) setEmail(address);
    const next=params.get("next");
    if(next && next.startsWith("/") && !next.startsWith("//") && !next.includes("\\")) setReturnTo(next);
    if(params.get("verified")==="1") setMessage("Your email is verified. Sign in with your email and password.");
  },[]);

  const submit = async (event:FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    setMessage("");
    if(!configured) {
      setError("The account API is not connected to this website yet. Your details have not been sent.");
      return;
    }
    setLoading(true);
    let path="";
    let payload:Record<string,unknown>={};
    if(mode==="register" && verificationRequested) {
      path="/api/v1/auth/verify-email";
      payload={email,code:verificationCode};
    } else if(mode==="register") {
      path="/api/v1/auth/register";
      payload={full_name:[firstName.trim(),lastName.trim()].filter(Boolean).join(" "),email,password,password_confirmation:confirmation,terms_accepted:terms,privacy_accepted:privacy,country_code:country||null,preferred_language:language};
    } else if(mode==="login") {
      path="/api/v1/auth/login";
      payload={email,password};
    } else if(mode==="forgot-password") {
      path="/api/v1/auth/forgot-password";
      payload={email};
    } else if(mode==="verify-email") {
      path="/api/v1/auth/verify-email";
      payload={email,code:verificationCode};
    } else {
      path="/api/v1/auth/reset-password";
      payload={token:verificationCode,new_password:password,password_confirmation:confirmation};
    }

    try {
      const response=await fetchWithNetworkDiagnostics(apiBase+path,{
        method:"POST",
        credentials:"include",
        headers:{"Content-Type":"application/json","Accept":"application/json"},
        body:JSON.stringify(payload)
      });
      const data=await response.json().catch(()=>({}));
      if(!response.ok) throw new Error(typeof data.detail==="string"?data.detail:"The request could not be completed.");
      const success=typeof data.message==="string"?data.message:"Request completed.";
      setMessage(success);
      if(mode==="login") {
        router.push(returnTo);
        router.refresh();
      } else if(mode==="register" && !verificationRequested) {
        setVerificationRequested(true);
        setPassword("");
        setConfirmation("");
        setVerificationCode("");
        setMessage("A six-digit verification code has been sent to your email. Enter it below to activate your account.");
      } else if(mode==="verify-email" || (mode==="register" && verificationRequested)) {
        router.push(`/login?verified=1&email=${encodeURIComponent(email)}&next=${encodeURIComponent(returnTo)}`);
      } else if(mode==="reset-password") {
        setTimeout(()=>router.push("/login"),900);
      }
    } catch(reason) {
      setError(reason instanceof Error?reason.message:"A network error occurred. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const resend = async () => {
    setError("");setMessage("");
    if(!configured){setError("The account API is not connected yet.");return;}
    if(!email.trim()){setError("Enter your email address first.");return;}
    setLoading(true);
    try {
      const response=await fetchWithNetworkDiagnostics(apiBase+"/api/v1/auth/resend-verification",{
        method:"POST",credentials:"include",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({email})
      });
      const data=await response.json().catch(()=>({}));
      if(!response.ok) throw new Error(typeof data.detail==="string"?data.detail:"Could not resend verification email.");
      setMessage(data.message||"If the account is eligible, a new verification code has been sent.");
    } catch(reason) {
      setError(reason instanceof Error?reason.message:"A network error occurred.");
    } finally {setLoading(false);}
  };

  const titles:Record<AuthMode,string>={
    register:"Create your RAHGO account",
    login:"Welcome back",
    "forgot-password":"Recover your account",
    "verify-email":"Verify your email address",
    "reset-password":"Choose a new password"
  };
  const descriptions:Record<AuthMode,string>={
    register:"Create an account to save opportunities, manage applications and receive relevant alerts.",
    login:"Sign in to access your saved opportunities and personal workspace.",
    "forgot-password":"Enter the email address linked to your RAHGO account.",
    "verify-email":"Enter the six-digit code sent to your email address. It expires after 10 minutes.",
    "reset-password":"Choose a new password. Your existing sessions will be signed out."
  };
  const disabled=!configured||loading;

  return (
    <div className="rahgo-auth-client">
      <div className="rahgo-auth-client-heading"><span><ShieldCheck size={16}/></span><div><h2>{mode==="register"&&verificationRequested?"Verify your email address":titles[mode]}</h2><p>{mode==="register"&&verificationRequested?"Enter the six-digit code sent to your email to activate your RAHGO account.":descriptions[mode]}</p></div></div>
      {!configured&&<div className="auth-preview-warning" role="status"><strong>Account service is not connected yet.</strong><span>These fields are disabled until the FastAPI URL, PostgreSQL database and email delivery service are configured. No password or personal information will be sent from this page.</span></div>}
      {configured&&<div className="rahgo-auth-security-note"><ShieldCheck size={15}/> Passwords are sent only to the secure RAHGO API and stored using Argon2id hashing.</div>}
      {error&&<div className="rahgo-auth-error" role="alert"><CircleAlert size={16}/>{error}</div>}
      {message&&<div className="rahgo-auth-success" role="status"><MailCheck size={16}/>{message}</div>}

      <form className="auth-form rahgo-auth-active-form" onSubmit={submit}>
        {mode==="register"&&!verificationRequested&&<>
          <div className="auth-two-column"><label className="auth-field"><span>First name</span><input required minLength={1} maxLength={90} value={firstName} onChange={e=>setFirstName(e.target.value)} autoComplete="given-name" placeholder="First name" disabled={disabled}/></label><label className="auth-field"><span>Second name</span><input required minLength={1} maxLength={90} value={lastName} onChange={e=>setLastName(e.target.value)} autoComplete="family-name" placeholder="Second name" disabled={disabled}/></label></div>
          <label className="auth-field"><span>Email address</span><input required type="email" value={email} onChange={e=>setEmail(e.target.value)} autoComplete="email" placeholder="you@example.com" disabled={disabled}/></label>
          <div className="auth-two-column">
            <label className="auth-field"><span>Country (optional)</span><select value={country} onChange={e=>setCountry(e.target.value)} disabled={disabled}><option value="">Select country</option>{studyDestinations.map(item=><option key={item.code} value={item.code}>{item.name}</option>)}</select></label>
            <label className="auth-field"><span>Preferred language</span><select value={language} onChange={e=>setLanguage(e.target.value)} disabled={disabled}>{launchLanguages.map(item=><option key={item.code} value={item.code}>{item.name}</option>)}</select></label>
          </div>
          <label className="auth-field"><span>Password</span><input required type="password" minLength={12} maxLength={128} value={password} onChange={e=>setPassword(e.target.value)} autoComplete="new-password" placeholder="At least 12 characters" disabled={disabled}/></label>
          <label className="auth-field"><span>Confirm password</span><input required type="password" minLength={12} maxLength={128} value={confirmation} onChange={e=>setConfirmation(e.target.value)} autoComplete="new-password" placeholder="Enter password again" disabled={disabled}/></label>
          <label className="auth-consent"><input type="checkbox" checked={terms} onChange={e=>setTerms(e.target.checked)} disabled={disabled}/> <span>I accept the <Link href="/terms">Terms</Link>.</span></label>
          <label className="auth-consent"><input type="checkbox" checked={privacy} onChange={e=>setPrivacy(e.target.checked)} disabled={disabled}/> <span>I have read the <Link href="/privacy">Privacy Policy</Link>.</span></label>
        </>}
        {mode==="login"&&<>
          <label className="auth-field"><span>Email address</span><input required type="email" value={email} onChange={e=>setEmail(e.target.value)} autoComplete="email" placeholder="you@example.com" disabled={disabled}/></label>
          <label className="auth-field"><span>Password</span><input required type="password" value={password} onChange={e=>setPassword(e.target.value)} autoComplete="current-password" placeholder="Your password" disabled={disabled}/></label>
          <div className="auth-form-meta"><Link href="/forgot-password">Forgot password?</Link></div>
        </>}
        {mode==="forgot-password"&&<label className="auth-field"><span>Email address</span><input required type="email" value={email} onChange={e=>setEmail(e.target.value)} autoComplete="email" placeholder="you@example.com" disabled={disabled}/></label>}
        {(mode==="verify-email"||(mode==="register"&&verificationRequested))&&<>
          <label className="auth-field"><span>Email address</span><input required type="email" value={email} onChange={e=>setEmail(e.target.value)} autoComplete="email" placeholder="you@example.com" disabled={disabled}/></label>
          <label className="auth-field"><span>Six-digit email code</span><input required value={verificationCode} onChange={e=>setVerificationCode(e.target.value.replace(/[^0-9]/g,"").slice(0,6))} inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" minLength={6} maxLength={6} placeholder="Enter 6-digit code" disabled={disabled}/></label>
          <button type="button" className="rahgo-auth-resend" onClick={resend} disabled={disabled}>Resend verification code</button>
        </>}
        {mode==="reset-password"&&<>
          <label className="auth-field"><span>Reset token</span><input required value={verificationCode} onChange={e=>setVerificationCode(e.target.value)} placeholder="Paste the token from your reset email link" disabled={disabled}/></label>
          <label className="auth-field"><span>New password</span><input required type="password" minLength={12} maxLength={128} value={password} onChange={e=>setPassword(e.target.value)} autoComplete="new-password" disabled={disabled}/></label>
          <label className="auth-field"><span>Confirm new password</span><input required type="password" minLength={12} maxLength={128} value={confirmation} onChange={e=>setConfirmation(e.target.value)} autoComplete="new-password" disabled={disabled}/></label>
        </>}
        <button className="primary-button auth-submit" type="submit" disabled={disabled}>
          {loading?<><LoaderCircle size={16} className="rahgo-feed-spin"/> Processing…</>:<>{mode==="register"&&verificationRequested?"Verify email":mode==="register"?"Create account":mode==="login"?"Log in":mode==="forgot-password"?"Send recovery link":mode==="verify-email"?"Verify email":"Reset password"} <ArrowRight size={16}/></>}
        </button>
      </form>
      <div className="rahgo-auth-switches">
        {mode!=="login"&&<span>Already have an account? <Link href="/login">Log in</Link></span>}
        {mode!=="register"&&<span>New to RAHGO? <Link href="/register">Create an account</Link></span>}
        {mode==="forgot-password"&&<span><Link href="/login">Back to login</Link></span>}
      </div>
    </div>
  );
}

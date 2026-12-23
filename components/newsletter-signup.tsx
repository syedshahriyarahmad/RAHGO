"use client";

import { fetchWithNetworkDiagnostics } from "@/lib/rahgo-network";

import { FormEvent, useState } from "react";
import { ArrowRight, CheckCircle2, CircleAlert, Mail } from "lucide-react";

export function NewsletterSignup() {
  const apiBase=(process.env.NEXT_PUBLIC_RAHGO_API_URL||"").replace(/\/$/,"");
  const [email,setEmail]=useState("");
  const [consent,setConsent]=useState(false);
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState("");
  const [error,setError]=useState("");
  const submit=async(event:FormEvent<HTMLFormElement>)=>{
    event.preventDefault();setMessage("");setError("");
    if(!apiBase){setError("Newsletter service is not connected yet.");return;}
    if(!consent){setError("Please confirm that you agree to receive RAHGO email updates.");return;}
    setBusy(true);
    try{
      const response=await fetchWithNetworkDiagnostics(apiBase+"/api/v1/newsletter/subscribe",{
        method:"POST",headers:{"Content-Type":"application/json","Accept":"application/json"},
        body:JSON.stringify({email,consent,consent_source:"homepage"})
      });
      const data=await response.json().catch(()=>({}));
      if(!response.ok)throw new Error(data.detail||"Newsletter signup could not be completed.");
      setMessage(data.message||"Check your inbox to confirm your subscription.");
      setEmail("");setConsent(false);
    }catch(reason){setError(reason instanceof Error?reason.message:"Could not connect to the newsletter service.");}
    finally{setBusy(false);}
  };
  return (
    <section className="rahgo-newsletter-section">
      <div className="container rahgo-newsletter-card">
        <div className="rahgo-newsletter-icon"><Mail size={24}/></div>
        <div className="rahgo-newsletter-copy">
          <span className="rahgo-kicker">STAY INFORMED</span>
          <h2>New opportunities, <em>straight to your inbox.</em></h2>
          <p>Receive relevant opportunity updates and deadlines. You can unsubscribe at any time.</p>
        </div>
        <form className="rahgo-newsletter-form" onSubmit={submit}>
          <label className="visually-hidden" htmlFor="rahgo-newsletter-email">Email address</label>
          <input id="rahgo-newsletter-email" type="email" required maxLength={320} placeholder="Enter your email address" value={email} onChange={event=>setEmail(event.target.value)}/>
          <label className="rahgo-newsletter-consent"><input type="checkbox" checked={consent} onChange={event=>setConsent(event.target.checked)}/><span>I agree to receive RAHGO email updates. <a href="/privacy">Privacy policy</a>.</span></label>
          <button type="submit" disabled={busy||!apiBase}>{busy?"Submitting…":"Subscribe"} <ArrowRight size={15}/></button>
          {!apiBase&&<small className="rahgo-newsletter-state">Email service is not connected yet.</small>}
          {error&&<small className="rahgo-newsletter-error"><CircleAlert size={13}/>{error}</small>}
          {message&&<small className="rahgo-newsletter-success"><CheckCircle2 size={13}/>{message}</small>}
        </form>
      </div>
    </section>
  );
}

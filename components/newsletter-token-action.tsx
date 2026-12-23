"use client";

import { fetchWithNetworkDiagnostics } from "@/lib/rahgo-network";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, CircleAlert, LoaderCircle } from "lucide-react";

export function NewsletterTokenAction({ mode, token }: { mode:"confirm"|"unsubscribe";token:string }) {
  const router=useRouter();
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState("");
  const [error,setError]=useState("");
  const apiBase=(process.env.NEXT_PUBLIC_RAHGO_API_URL||"").replace(/\/$/,"");
  const run=async()=>{
    setBusy(true);setMessage("");setError("");
    try{
      if(!apiBase)throw new Error("Newsletter service is not connected to this website.");
      if(!token)throw new Error("The email link is missing its security token.");
      const response=await fetchWithNetworkDiagnostics(apiBase+"/api/v1/newsletter/"+mode,{
        method:"POST",headers:{"Content-Type":"application/json","Accept":"application/json"},
        body:JSON.stringify({token})
      });
      const data=await response.json().catch(()=>({}));
      if(!response.ok)throw new Error(data.detail||"This newsletter link could not be used.");
      setMessage(data.message|| (mode==="confirm"?"Subscription confirmed.":"You have been unsubscribed."));
      router.refresh();
    }catch(reason){setError(reason instanceof Error?reason.message:"The request failed.");}
    finally{setBusy(false);}
  };
  return <div className="rahgo-newsletter-token"><p>{mode==="confirm"?"Confirm that you want RAHGO email updates.":"Stop receiving RAHGO newsletter emails."}</p><button onClick={run} disabled={busy||!apiBase||!token}>{busy?<><LoaderCircle size={15}/> Processing…</>:mode==="confirm"?"Confirm subscription":"Unsubscribe"}</button>{!apiBase&&<small>Newsletter service is not connected yet.</small>}{message&&<strong className="success"><CheckCircle2 size={15}/>{message}</strong>}{error&&<strong className="error"><CircleAlert size={15}/>{error}</strong>}</div>;
}

"use client";

import { fetchWithNetworkDiagnostics } from "@/lib/rahgo-network";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, CircleAlert, RefreshCw } from "lucide-react";

type Compared={
  id:string;slug:string;title:string;provider_name?:string|null;kind:string;subcategory?:string|null;
  country_code?:string|null;degree_level?:string|null;field_of_study?:string[]|null;
  eligible_nationalities?:string[]|null;funding_type?:string|null;tuition_coverage?:string|null;
  tuition_fee_amount?:string|number|null;tuition_fee_currency?:string|null;application_fee_status?:string|null;
  application_fee_amount?:string|number|null;application_fee_currency?:string|null;compensation_status?:string|null;
  salary_amount?:string|number|null;salary_currency?:string|null;stipend_amount?:string|number|null;stipend_currency?:string|null;
  duration_text?:string|null;opening_date?:string|null;deadline?:string|null;ielts_requirement?:string|null;
  ielts_not_required?:boolean|null;toefl_requirement?:string|null;entrance_exam?:string|null;
  entrance_exam_required?:boolean|null;english_taught?:boolean|null;visa_sponsorship?:boolean|null;
  verification_status:string;official_url:string;
};
const rows:[keyof Compared,string][]=[
 ["provider_name","Provider"],["kind","Category"],["country_code","Country"],["degree_level","Degree level"],
 ["field_of_study","Fields"],["eligible_nationalities","Eligible nationalities"],["funding_type","Funding"],
 ["tuition_coverage","Tuition coverage"],["tuition_fee_amount","Tuition fee"],["application_fee_status","Application fee status"],
 ["application_fee_amount","Application fee"],["compensation_status","Compensation"],["salary_amount","Salary"],
 ["stipend_amount","Stipend"],["duration_text","Duration"],["opening_date","Opening date"],["deadline","Deadline"],
 ["ielts_requirement","IELTS"],["ielts_not_required","IELTS required"],["toefl_requirement","TOEFL"],
 ["entrance_exam","Entrance exam"],["entrance_exam_required","Entrance exam required"],["english_taught","English taught"],
 ["visa_sponsorship","Visa sponsorship"],["verification_status","Verification status"]
];
function value(row:Compared,key:keyof Compared){
 const data=row[key];
 if(data===null||data===undefined||data==="")return "Not stated";
 if(Array.isArray(data))return data.join(", ");
 if(typeof data==="boolean")return data?"Yes":"No";
 if(key==="deadline"||key==="opening_date")return new Date(String(data)).toLocaleString();
 if(key==="tuition_fee_amount")return String(data)+" "+(row.tuition_fee_currency||"");
 if(key==="application_fee_amount")return String(data)+" "+(row.application_fee_currency||"");
 if(key==="salary_amount")return String(data)+" "+(row.salary_currency||"");
 if(key==="stipend_amount")return String(data)+" "+(row.stipend_currency||"");
 return String(data);
}

export function OpportunityCompare({ids}:{ids:string[]}){
 const [items,setItems]=useState<Compared[]>([]);
 const [loading,setLoading]=useState(true);
 const [error,setError]=useState("");
 useEffect(()=>{
  const base=(process.env.NEXT_PUBLIC_RAHGO_API_URL||"").replace(/\/$/,"");
  if(!base){setError("The RAHGO API is not connected.");setLoading(false);return;}
  if(ids.length<2||ids.length>3){setError("Select two or three opportunity listings to compare.");setLoading(false);return;}
  const controller=new AbortController();
  const query=ids.map(id=>"ids="+encodeURIComponent(id)).join("&");
  fetchWithNetworkDiagnostics(base+"/api/v1/compare?"+query,{signal:controller.signal,cache:"no-store"})
   .then(async response=>{if(!response.ok){const data=await response.json().catch(()=>({}));throw new Error(data.detail||"Could not compare these listings.");}return response.json();})
   .then(data=>setItems(data.items||[]))
   .catch(reason=>{if(reason.name!=="AbortError")setError(reason.message||"Comparison failed.");})
   .finally(()=>setLoading(false));
  return ()=>controller.abort();
 },[ids]);
 if(loading)return <div className="rahgo-feed-message"><RefreshCw size={16} className="rahgo-feed-spin"/> Loading comparison…</div>;
 if(error)return <div className="rahgo-feed-message error"><CircleAlert size={17}/>{error}</div>;
 return <main className="rahgo-compare-page">
  <Link href="/explore" className="rahgo-compare-back"><ArrowLeft size={14}/> Back to explore</Link>
  <header><span>OPPORTUNITY COMPARISON</span><h1>Compare opportunities</h1><p>Compare verified details side by side. Missing fields remain marked as not stated.</p></header>
  <div className="rahgo-compare-table-wrap"><table className="rahgo-compare-table"><thead><tr><th>Detail</th>{items.map(item=><th key={item.id}><strong>{item.title}</strong><small>{item.provider_name||item.kind}</small><a href={"/opportunity/"+item.slug}>Open listing</a></th>)}</tr></thead><tbody>{rows.map(([key,label])=><tr key={String(key)}><th>{label}</th>{items.map(item=><td key={item.id}>{value(item,key)}</td>)}</tr>)}</tbody></table></div>
 </main>;
}

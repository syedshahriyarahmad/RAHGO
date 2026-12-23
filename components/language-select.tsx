"use client";

import { useEffect, useState } from "react";
import { Globe2 } from "lucide-react";

type Language = { code:string; name:string; direction:"ltr"|"rtl" };

const fallback:Language[]=[{code:"en",name:"English",direction:"ltr"}];

function readCookie(name:string) {
  if (typeof document==="undefined") return "";
  const prefix=name+"=";
  return document.cookie.split(";").map(value=>value.trim()).find(value=>value.startsWith(prefix))?.slice(prefix.length) || "";
}

export function LanguageSelect() {
  const [languages,setLanguages]=useState<Language[]>(fallback);
  const [selected,setSelected]=useState("en");
  const [connected,setConnected]=useState(false);

  useEffect(()=>{
    setSelected(readCookie("rahgo_language") || "en");
    const apiBase=(process.env.NEXT_PUBLIC_RAHGO_API_URL||"").replace(/\/$/,"");
    if(!apiBase)return;
    const controller=new AbortController();
    fetch(apiBase+"/api/v1/languages",{signal:controller.signal,cache:"no-store"})
      .then(async response=>{
        if(!response.ok)throw new Error("Language catalogue unavailable");
        return response.json() as Promise<Language[]>;
      })
      .then(rows=>{
        const enabled=Array.isArray(rows)?rows.filter(row=>row.code&&row.name&&(row.direction==="ltr"||row.direction==="rtl")):[];
        if(enabled.length){setLanguages(enabled);setConnected(true);}
      })
      .catch(()=>{});
    return ()=>controller.abort();
  },[]);

  const changeLanguage=(code:string)=>{
    const language=languages.find(item=>item.code===code);
    if(!language)return;
    setSelected(code);
    document.cookie="rahgo_language="+encodeURIComponent(code)+"; path=/; max-age=31536000; SameSite=Lax";
    document.documentElement.lang=code;
    document.documentElement.dir=language.direction;
    // A reload lets server-rendered content and any enabled translation bundle
    // read the newly selected language consistently.
    window.location.reload();
  };

  return (
    <label className="language-control">
      <Globe2 size={15} aria-hidden="true"/>
      <span className="visually-hidden">Select language</span>
      <select aria-label="Select language" value={languages.some(item=>item.code===selected)?selected:"en"} onChange={event=>changeLanguage(event.target.value)}>
        {languages.map(language=><option key={language.code} value={language.code}>{language.code.toUpperCase()} · {language.name}</option>)}
      </select>
      {!connected&&<span className="visually-hidden">Only English is enabled until the language API is connected.</span>}
    </label>
  );
}

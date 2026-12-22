"use client";

import Link from "next/link";
import { ArrowUpRight, CheckCircle2, CircleAlert, ExternalLink, PauseCircle, ShieldCheck } from "lucide-react";
import { SiteFooter, SiteHeader } from "@/components/site-shell";
import { sourceCandidates } from "@/config/source-candidates";

function statusLabel(status: string) {
  if (status === "pilot-tested") return "Read-only pilot tested";
  if (status === "fetched") return "Public page fetched";
  if (status === "needs-endpoint-check") return "Endpoint needs checking";
  return "Paused";
}

export default function SourceManagerPage() {
  return (
    <>
      <SiteHeader />
      <main className="admin-ai-page">
        <div className="container admin-ai-container">
          <div className="admin-ai-breadcrumb"><Link href="/admin">Admin</Link><span>/</span><Link href="/admin/ai-agents">AI Agents</Link><span>/</span><strong>Source Manager</strong></div>
          <section className="admin-ai-hero source-manager-hero">
            <div>
              <span className="admin-ai-eyebrow"><ShieldCheck size={14}/> SOURCE GOVERNANCE</span>
              <h1>Source Manager</h1>
              <p>Candidate provider websites discovered and checked using TinyFish. These are source proposals, not permission to scrape, publish or bypass provider access controls.</p>
            </div>
            <div className="admin-ai-hero-icon"><ShieldCheck size={39}/><span/></div>
          </section>
          <div className="admin-ai-lock-notice" role="status">
            <LockKeyholeIcon />
            <div><strong>Human source approval is still required.</strong><p>Every source must be reviewed for official ownership, terms, robots rules, allowed collection method, update frequency and evidence quality. All new candidates remain pending approval.</p></div>
          </div>
          <div className="admin-ai-section-heading source-list-heading">
            <div><span className="admin-ai-kicker">INITIAL DISCOVERY SET</span><h2>{sourceCandidates.length} source candidates</h2><p>Checked on 22 December 2026. A source page being readable does not automatically authorize automated collection.</p></div>
            <Link href="/admin/ai-agents">AI Control Center <ArrowUpRight size={15}/></Link>
          </div>
          <div className="admin-source-list">
            {sourceCandidates.map((source) => (
              <article className={"admin-source-card source-" + source.status} key={source.id}>
                <div className="admin-source-card-top">
                  <span className="admin-source-icon">{source.status === "paused" ? <PauseCircle size={19}/> : source.status === "pilot-tested" ? <CheckCircle2 size={19}/> : <CircleAlert size={19}/>}</span>
                  <span className={"admin-source-status " + source.status}>{statusLabel(source.status)}</span>
                  {source.approval === "pending-admin-approval" && <span className="admin-source-pending">Pending admin approval</span>}
                </div>
                <div className="admin-source-main">
                  <div><small>{source.category}</small><h3>{source.name}</h3><p>{source.notes}</p></div>
                  <a href={source.url} target="_blank" rel="noreferrer">Open official source <ExternalLink size={14}/></a>
                </div>
                <div className="admin-source-meta"><span><strong>Source type</strong>{source.sourceType}</span><span><strong>Check method</strong>{source.method}</span><span><strong>Last checked</strong>{source.testedOn}</span></div>
              </article>
            ))}
          </div>
          <div className="admin-ai-next">
            <div><CircleAlert size={19}/><span><strong>Important source restriction</strong><small>DAAD is paused based on its own incident notice. Do not ingest DAAD listings until the official service is restored and rechecked. UNV live assignments are on its separate Unified Volunteering Platform; do not bypass its sign-in.</small></span></div>
          </div>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}

function LockKeyholeIcon() {
  return <span className="admin-ai-notice-icon"><ShieldCheck size={20}/></span>;
}

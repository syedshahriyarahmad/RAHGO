"use client";

import Link from "next/link";
import {
  Activity, Bot, CheckCircle2, CircleAlert, Clock3, ExternalLink,
  LockKeyhole, Network, PauseCircle, ShieldCheck, Sparkles, Workflow
} from "lucide-react";
import { SiteFooter, SiteHeader } from "@/components/site-shell";
import { rahgoAgents, domainDiscoveryAgents, aiPipelineStages } from "@/config/ai-agents";

export default function AIAgentControlCenterPage() {
  return (
    <>
      <SiteHeader />
      <main className="admin-ai-page">
        <div className="container admin-ai-container">
          <div className="admin-ai-breadcrumb"><Link href="/admin">Admin</Link><span>/</span><strong>AI Agent Control Center</strong></div>
          <section className="admin-ai-hero">
            <div>
              <span className="admin-ai-eyebrow"><Sparkles size={14}/> RAHGO INTERNAL OPERATIONS</span>
              <h1>AI Agent Control Center</h1>
              <p>Manage the opportunity discovery pipeline, inspect source checks and keep every new listing private until a human administrator approves it.</p>
            </div>
            <div className="admin-ai-hero-icon"><Network size={39}/><span/></div>
          </section>

          <div className="admin-ai-lock-notice" role="status">
            <LockKeyhole size={20}/>
            <div>
              <strong>Read-only admin preview — access control and execution are not active.</strong>
              <p>RAHGO does not yet have deployed admin authentication, PostgreSQL run history or its own TinyFish API key. This page is a read-only preview. It is not password-protected yet and cannot start production jobs. Do not enter secrets here. No browser credentials or source data are collected here.</p>
            </div>
          </div>

          <section className="admin-ai-status-grid" aria-label="Integration status">
            <article><span className="admin-ai-status-icon blue"><Bot size={18}/></span><div><small>Agent registry</small><strong>27 agent roles defined</strong><em>Configuration added</em></div></article>
            <article><span className="admin-ai-status-icon teal"><Activity size={18}/></span><div><small>TinyFish adapter</small><strong>Code scaffold added</strong><em>RAHGO API key not configured</em></div></article>
            <article><span className="admin-ai-status-icon amber"><Clock3 size={18}/></span><div><small>Run persistence</small><strong>Not connected</strong><em>PostgreSQL backend required</em></div></article>
            <article><span className="admin-ai-status-icon green"><ShieldCheck size={18}/></span><div><small>Publishing gate</small><strong>Human approval required</strong><em>Automatic publishing prohibited</em></div></article>
          </section>

          <section className="admin-ai-panel">
            <div className="admin-ai-panel-heading">
              <div><span className="admin-ai-kicker">EXTERNAL WEB AGENT</span><h2>TinyFish connection</h2><p>TinyFish can search, read public webpages and operate a cloud browser. RAHGO must call it from a protected server-side integration; the API key must never be placed in frontend code.</p></div>
              <span className="admin-ai-provider-mark">TF</span>
            </div>
            <div className="admin-ai-connection-row">
              <div className="admin-ai-connection-state"><span className="status-dot pending"/><span><strong>Not connected to RAHGO runtime</strong><small>A read-only EURAXESS source pilot was tested separately. It is not an active RAHGO connection.</small></span></div>
              <div className="admin-ai-external-links">
                <a href="https://agent.tinyfish.ai/" target="_blank" rel="noreferrer">Open TinyFish <ExternalLink size={14}/></a>
                <a href="https://agent.tinyfish.ai/api-keys" target="_blank" rel="noreferrer">Create API key <ExternalLink size={14}/></a>
              </div>
            </div>
            <div className="admin-ai-setup-steps">
              <div><b>1</b><span><strong>Create a TinyFish API key</strong><small>Use your TinyFish account. Never paste the key into chat or commit it to GitHub.</small></span></div>
              <div><b>2</b><span><strong>Store it on the backend</strong><small>Set <code>TINYFISH_API_KEY</code> as a server-side secret when the RAHGO API environment is deployed.</small></span></div>
              <div><b>3</b><span><strong>Enable protected jobs</strong><small>Connect admin RBAC, PostgreSQL run logs, source approvals, budgets and emergency stop first.</small></span></div>
            </div>
            <Link className="admin-ai-doc-link" href="/admin/sources">Review source candidates <ExternalLink size={14}/></Link>
          </section>

          <section className="admin-ai-section">
            <div className="admin-ai-section-heading"><div><span className="admin-ai-kicker">SPECIALIZED WORKERS</span><h2>RAHGO agent registry</h2><p>Separate agents have narrow responsibilities. None is enabled for unattended production execution.</p></div><span className="admin-ai-count">12 CORE AGENTS</span></div>
            <div className="admin-ai-agent-grid">
              {rahgoAgents.map((agent) => (
                <article className="admin-ai-agent-card" key={agent.id}>
                  <div className="admin-ai-agent-top"><span className="admin-ai-agent-symbol"><Bot size={17}/></span><span className="admin-ai-agent-state"><PauseCircle size={13}/> Not enabled</span></div>
                  <small>{agent.phase}</small>
                  <h3>{agent.name}</h3>
                  <p>{agent.responsibility}</p>
                  <div className="admin-ai-output"><span>Expected output</span><strong>{agent.output}</strong></div>
                </article>
              ))}
            </div>
          </section>


          <section className="admin-ai-section">
            <div className="admin-ai-section-heading"><div><span className="admin-ai-kicker">CATEGORY-SPECIFIC DISCOVERY</span><h2>15 domain discovery agents</h2><p>These specialists prepare category-specific drafts. They are configuration only and are not yet scheduled or active.</p></div><span className="admin-ai-count">15 SPECIALISTS</span></div>
            <div className="admin-ai-agent-grid">
              {domainDiscoveryAgents.map((agent) => (
                <article className="admin-ai-agent-card" key={agent.id}>
                  <div className="admin-ai-agent-top"><span className="admin-ai-agent-symbol"><Bot size={17}/></span><span className="admin-ai-agent-state"><PauseCircle size={13}/> Not enabled</span></div>
                  <small>{agent.phase}</small><h3>{agent.name}</h3><p>{agent.responsibility}</p>
                  <div className="admin-ai-output"><span>Expected output</span><strong>{agent.output}</strong></div>
                </article>
              ))}
            </div>
          </section>

          <section className="admin-ai-panel admin-ai-pipeline">
            <div className="admin-ai-section-heading"><div><span className="admin-ai-kicker">NO SHORTCUTS TO PUBLISHING</span><h2>Required AI workflow</h2><p>Every new listing must pass the checks and reach the human-review gate.</p></div><Workflow size={28}/></div>
            <div className="admin-ai-pipeline-steps">
              {aiPipelineStages.map((stage, i) => <div key={stage}><span>{String(i + 1).padStart(2,"0")}</span><strong>{stage}</strong></div>)}
            </div>
            <div className="admin-ai-human-gate"><CheckCircle2 size={18}/><span><strong>Final decision belongs to an authorized human reviewer.</strong><small>AI can prepare evidence and warnings. It cannot publish, approve, or mark an opportunity as verified.</small></span></div>
          </section>

          <section className="admin-ai-next">
            <div><CircleAlert size={19}/><span><strong>What is still required before this can run?</strong><small>FastAPI deployment · PostgreSQL and migrations · admin JWT/RBAC · TinyFish API key · usage budgets · audit logs · approved source records · worker queue and emergency stop.</small></span></div>
            <Link href="/admin/sources">Open Source Manager <ExternalLink size={15}/></Link>
          </section>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}

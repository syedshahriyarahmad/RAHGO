import Link from "next/link";
import { SiteFooter, SiteHeader } from "@/components/site-shell";
import { AIAgentWorkspace } from "@/components/ai-agent-workspace";

export const metadata = {
  title: "AI Agent Control Center | RAHGO",
  robots: { index: false, follow: false },
};

export default function AIAgentControlCenterPage() {
  return (
    <>
      <SiteHeader />
      <main className="admin-ai-page">
        <div className="container admin-ai-container">
          <div className="admin-ai-breadcrumb"><Link href="/admin">Admin</Link><span>/</span><strong>AI Agent Control Center</strong></div>
          <section className="admin-ai-hero">
            <div>
              <span className="admin-ai-eyebrow">RAHGO INTERNAL OPERATIONS</span>
              <h1>AI Agent Control Center</h1>
              <p>View registered agent roles, start or pause supported workers, inspect background tasks and retry eligible failures.</p>
            </div>
          </section>
          <AIAgentWorkspace />
        </div>
      </main>
      <SiteFooter />
    </>
  );
}

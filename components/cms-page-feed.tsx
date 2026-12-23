"use client";

import { fetchWithNetworkDiagnostics } from "@/lib/rahgo-network";

import { useEffect, useState } from "react";
import { AlertCircle, FileText, LoaderCircle } from "lucide-react";

type CmsRecord = {
  slug: string;
  title: string;
  body_markdown: string;
  updated_at: string;
};

function MarkdownContent({ value }: { value: string }) {
  const blocks = value.split(/\n\s*\n/).map((block) => block.trim()).filter(Boolean);
  return (
    <div className="rahgo-cms-markdown">
      {blocks.map((block, index) => {
        const lines = block.split("\n");
        const heading = block.match(/^(#{1,4})\s+(.+)$/);
        if (heading) {
          const level = heading[1].length;
          const content = heading[2];
          if (level === 1) return <h2 key={index}>{content}</h2>;
          if (level === 2) return <h3 key={index}>{content}</h3>;
          if (level === 3) return <h4 key={index}>{content}</h4>;
          return <h5 key={index}>{content}</h5>;
        }
        if (lines.every((line) => /^\s*[-*]\s+/.test(line))) {
          return <ul key={index}>{lines.map((line, i) => <li key={i}>{line.replace(/^\s*[-*]\s+/, "")}</li>)}</ul>;
        }
        if (lines.every((line) => /^\s*\d+\.\s+/.test(line))) {
          return <ol key={index}>{lines.map((line, i) => <li key={i}>{line.replace(/^\s*\d+\.\s+/, "")}</li>)}</ol>;
        }
        return <p key={index}>{block}</p>;
      })}
    </div>
  );
}

export function CmsPageFeed({
  slug,
  title,
  summary,
  isPolicy = false,
}: {
  slug: string;
  title: string;
  summary: string;
  isPolicy?: boolean;
}) {
  const apiBase = (process.env.NEXT_PUBLIC_RAHGO_API_URL || "").replace(/\/$/, "");
  const [record, setRecord] = useState<CmsRecord | null>(null);
  const [state, setState] = useState<"loading" | "missing" | "ready" | "unavailable">("loading");

  useEffect(() => {
    if (!apiBase) {
      setState("missing");
      return;
    }
    const controller = new AbortController();
    fetchWithNetworkDiagnostics(apiBase + "/api/v1/pages/" + encodeURIComponent(slug), {
      signal: controller.signal,
      cache: "no-store",
      headers: { Accept: "application/json" },
    })
      .then(async (response) => {
        if (response.status === 404) {
          setState("unavailable");
          return null;
        }
        if (!response.ok) throw new Error("CMS page request failed.");
        return response.json() as Promise<CmsRecord>;
      })
      .then((value) => {
        if (value) {
          setRecord(value);
          setState("ready");
        }
      })
      .catch((error: unknown) => {
        if (error instanceof Error && error.name === "AbortError") return;
        setState("unavailable");
      });
    return () => controller.abort();
  }, [apiBase, slug]);

  if (state === "loading") return <div className="rahgo-cms-state"><LoaderCircle size={16} className="rahgo-feed-spin" /> Loading published page…</div>;
  if (state === "ready" && record) {
    return (
      <article className="rahgo-cms-page">
        <div className="rahgo-cms-published"><FileText size={14} /> Published page · updated {new Date(record.updated_at).toLocaleDateString()}</div>
        <MarkdownContent value={record.body_markdown} />
      </article>
    );
  }
  return (
    <article className="rahgo-cms-placeholder">
      <div className="rahgo-cms-placeholder-icon"><AlertCircle size={20} /></div>
      <div>
        <h2>{title}</h2>
        <p>{isPolicy
          ? "This policy has not been published by RAHGO administrators. The description below is a status note, not a legal policy."
          : summary}</p>
        <small>{state === "missing"
          ? "Website CMS is not connected because the RAHGO API URL is not configured."
          : "No published CMS content exists for this page yet."}</small>
      </div>
    </article>
  );
}

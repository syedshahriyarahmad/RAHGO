"use client";

import { useState, type FormEvent } from "react";
import { MessageCircle, Send, X, Bot } from "lucide-react";
import { RAHGO_SUPPORT_PHONE } from "@/components/support-contact";

type ChatMessage = { role: "user" | "assistant"; text: string };
const whatsappNumber = RAHGO_SUPPORT_PHONE.replace(/\D/g, "");

export function SiteAssistants() {
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    { role: "assistant", text: "Hello! I can help explain how RAHGO works, how to browse opportunities and how to prepare an application. For current eligibility or deadlines, always check the official provider listing." }
  ]);

  const send = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const clean = message.trim();
    if (!clean || sending) return;
    setMessages(current => [...current, { role: "user", text: clean }]);
    setMessage("");
    setSending(true);
    try {
      const api = (process.env.NEXT_PUBLIC_RAHGO_API_URL || "").replace(/\/$/, "");
      if (!api) throw new Error("The RAHGO assistant service is not connected yet.");
      const response = await fetch(api + "/api/v1/ai/public-assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ message: clean })
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(typeof result.detail === "string" ? result.detail : "The assistant is temporarily unavailable.");
      setMessages(current => [...current, { role: "assistant", text: result.answer || "I could not generate an answer. Please try again." }]);
    } catch (error) {
      const reason = error instanceof Error ? error.message : "The assistant is temporarily unavailable.";
      setMessages(current => [...current, { role: "assistant", text: reason + " You can contact RAHGO support on WhatsApp instead." }]);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="rahgo-site-assistants">
      {open && <section className="rahgo-assistant-panel" aria-label="RAHGO AI assistant">
        <header><strong><Bot size={17}/> RAHGO Assistant</strong><button type="button" onClick={() => setOpen(false)} aria-label="Close assistant"><X size={18}/></button></header>
        <div className="rahgo-assistant-messages" aria-live="polite">
          {messages.map((item, index) => <div className={"rahgo-assistant-message " + item.role} key={index}>{item.text}</div>)}
          {sending && <div className="rahgo-assistant-message">Checking your question…</div>}
        </div>
        <p className="rahgo-assistant-note">AI responses can be wrong. Verify deadlines, eligibility and application instructions with the official provider.</p>
        <form className="rahgo-assistant-compose" onSubmit={send}>
          <input value={message} onChange={event => setMessage(event.target.value)} maxLength={4000} placeholder="Ask about jobs, scholarships or RAHGO…" aria-label="Message the RAHGO assistant"/>
          <button type="submit" disabled={sending || !message.trim()} aria-label="Send message"><Send size={16}/></button>
        </form>
      </section>}
      <button type="button" className="rahgo-ai-float" onClick={() => setOpen(value => !value)} aria-expanded={open}><Bot size={18}/> Ask RAHGO AI</button>
      <a className="rahgo-whatsapp-float" href={"https://wa.me/" + whatsappNumber + "?text=Hello%20RAHGO%20Support"} target="_blank" rel="noopener noreferrer"><MessageCircle size={18}/> WhatsApp help</a>
    </div>
  );
}

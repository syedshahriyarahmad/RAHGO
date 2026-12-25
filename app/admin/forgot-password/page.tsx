"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { fetchWithNetworkDiagnostics } from "@/lib/rahgo-network";

export default function AdminForgotPasswordPage() {
  const apiBase = (process.env.NEXT_PUBLIC_RAHGO_API_URL || "").replace(/\/$/, "");
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true); setError(""); setMessage("");
    try {
      if (!apiBase) throw new Error("The RAHGO API is not configured.");
      const response = await fetchWithNetworkDiagnostics(apiBase + "/api/v1/admin/auth/forgot-password", {
        method: "POST", credentials: "include",
        headers: { "Content-Type": "application/json", "Accept": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(typeof data.detail === "string" ? data.detail : "Could not request a password reset.");
      setMessage(data.message || "If an active administrator account exists for that address, a reset email has been sent.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Password recovery request failed.");
    } finally { setBusy(false); }
  };

  return <main className="rahgo-admin-login-page">
    <Link className="rahgo-admin-back" href="/admin/login">← Back to administrator sign in</Link>
    <section className="rahgo-admin-login">
      <span className="rahgo-admin-overline">ACCOUNT RECOVERY</span>
      <h1>Reset administrator password</h1>
      <p>Enter the email address connected to your RAHGO administrator account. We will send a single-use reset link if the account is eligible.</p>
      {error && <div className="rahgo-admin-error" role="alert">{error}</div>}
      {message && <div className="rahgo-admin-notice" role="status">{message}</div>}
      <form onSubmit={submit}>
        <label>Email address<input type="email" value={email} onChange={e => setEmail(e.target.value)} required autoComplete="email" disabled={busy} /></label>
        <button type="submit" disabled={busy || !apiBase}>{busy ? "Sending…" : "Send reset link"}</button>
      </form>
      <small>For security, the response does not reveal whether an administrator email exists.</small>
    </section>
  </main>;
}

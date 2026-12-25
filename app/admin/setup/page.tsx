"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";

export const metadata = {
  title: "Initial Administrator Setup | RAHGO",
  robots: { index: false, follow: false },
};

export default function AdminSetupPage() {
  const [fullName, setFullName] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSuccess("");
    if (password !== confirmation) {
      setError("Password confirmation does not match.");
      return;
    }
    setBusy(true);
    try {
      const response = await fetch("/api/admin/bootstrap", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Accept": "application/json" },
        body: JSON.stringify({
          full_name: fullName,
          email: "syedshahriyarcer@gmail.com",
          password,
        }),
        cache: "no-store",
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(typeof data.detail === "string" ? data.detail : "Administrator setup failed.");
      }
      setPassword("");
      setConfirmation("");
      setSuccess(data.next_step || "Super Admin account created. Sign in and enable MFA.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Administrator setup failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="rahgo-admin-login-page">
      <Link className="rahgo-admin-back" href="/admin/login">← Back to administrator sign in</Link>
      <section className="rahgo-admin-login">
        <span className="rahgo-admin-overline">ONE-TIME SECURE SETUP</span>
        <h1>Create the first Super Admin</h1>
        <p>This protected setup is only for the initial RAHGO administrator. The account email is fixed to the designated owner address.</p>
        {error && <div className="rahgo-admin-error" role="alert">{error}</div>}
        {success && <div className="rahgo-admin-notice" role="status">{success} <Link href="/admin/login">Go to sign in</Link></div>}
        {!success && <form onSubmit={submit}>
          <label>Full name
            <input value={fullName} onChange={event => setFullName(event.target.value)} required minLength={2} maxLength={180} autoComplete="name" disabled={busy} />
          </label>
          <label>Administrator email
            <input value="syedshahriyarcer@gmail.com" readOnly aria-readonly="true" />
          </label>
          <label>Create a new password
            <input type="password" value={password} onChange={event => setPassword(event.target.value)} required minLength={12} maxLength={128} autoComplete="new-password" disabled={busy} />
          </label>
          <label>Confirm new password
            <input type="password" value={confirmation} onChange={event => setConfirmation(event.target.value)} required minLength={12} maxLength={128} autoComplete="new-password" disabled={busy} />
          </label>
          <small>Use at least 12 characters, including upper-case, lower-case and a number. Choose a unique password and do not share it in chat.</small>
          <button type="submit" disabled={busy}>{busy ? "Creating secure account…" : "Create Super Admin account"}</button>
        </form>}
      </section>
    </main>
  );
}

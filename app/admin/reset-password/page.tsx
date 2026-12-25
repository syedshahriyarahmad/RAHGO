"use client";

import { FormEvent, Suspense, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import Link from "next/link";
import { fetchWithNetworkDiagnostics } from "@/lib/rahgo-network";

function AdminResetPasswordForm() {
  const params = useSearchParams();
  const router = useRouter();
  const token = params.get("token") || "";
  const apiBase = (process.env.NEXT_PUBLIC_RAHGO_API_URL || "").replace(/\/$/, "");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setBusy(true); setError("");
    try {
      if (!apiBase) throw new Error("The RAHGO API is not configured.");
      if (!token) throw new Error("The reset link is missing its token. Request a new link.");
      const response = await fetchWithNetworkDiagnostics(apiBase + "/api/v1/admin/auth/reset-password", {
        method: "POST", credentials: "include",
        headers: { "Content-Type": "application/json", "Accept": "application/json" },
        body: JSON.stringify({ token, new_password: password, password_confirmation: confirmation }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(typeof data.detail === "string" ? data.detail : "Could not reset the administrator password.");
      router.replace("/admin/login?password-reset=success");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Password reset failed.");
    } finally { setBusy(false); }
  };

  return <main className="rahgo-admin-login-page">
    <Link className="rahgo-admin-back" href="/admin/login">← Back to administrator sign in</Link>
    <section className="rahgo-admin-login">
      <span className="rahgo-admin-overline">SECURE PASSWORD RESET</span>
      <h1>Create a new administrator password</h1>
      <p>Use at least 12 characters, including uppercase, lowercase and a number. The reset link expires after 30 minutes and can be used once.</p>
      {!token && <div className="rahgo-admin-error" role="alert">The reset token is missing. <Link href="/admin/forgot-password">Request another reset link</Link>.</div>}
      {error && <div className="rahgo-admin-error" role="alert">{error}</div>}
      <form onSubmit={submit}>
        <label>New password<input type="password" value={password} onChange={e => setPassword(e.target.value)} minLength={12} maxLength={128} required autoComplete="new-password" disabled={busy || !token} /></label>
        <label>Confirm new password<input type="password" value={confirmation} onChange={e => setConfirmation(e.target.value)} minLength={12} maxLength={128} required autoComplete="new-password" disabled={busy || !token} /></label>
        <button type="submit" disabled={busy || !apiBase || !token}>{busy ? "Updating…" : "Reset password"}</button>
      </form>
      <small>All active administrator sessions will be signed out after a successful reset.</small>
    </section>
  </main>;
}

export default function AdminResetPasswordPage() {
  return <Suspense fallback={<main className="rahgo-admin-login-page">Loading secure reset form…</main>}><AdminResetPasswordForm /></Suspense>;
}

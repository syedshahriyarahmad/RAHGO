import { NextRequest, NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ALLOWED_ORIGINS = new Set([
  "https://rahgo.vercel.app",
  "https://rahgo-syedshahriyarahmad.vercel.app",
]);

export async function POST(request: NextRequest) {
  const origin = request.headers.get("origin");
  if (!origin || !ALLOWED_ORIGINS.has(origin.replace(/\/$/, ""))) {
    return NextResponse.json({ detail: "Request origin is not allowed." }, { status: 403 });
  }

  if (!request.headers.get("content-type")?.toLowerCase().includes("application/json")) {
    return NextResponse.json({ detail: "A JSON request is required." }, { status: 415 });
  }

  const apiBase = process.env.NEXT_PUBLIC_RAHGO_API_URL?.trim().replace(/\/+$/, "");
  const bootstrapToken = process.env.RAHGO_ADMIN_BOOTSTRAP_TOKEN;
  const ownerSetupCode = process.env.RAHGO_ADMIN_SETUP_CODE;
  if (!apiBase || !bootstrapToken || bootstrapToken.length < 32 || !ownerSetupCode || ownerSetupCode.length < 32) {
    return NextResponse.json({ detail: "Initial administrator setup is not configured. Contact the platform owner." }, { status: 503 });
  }

  let raw: string;
  try {
    raw = await request.text();
    if (raw.length > 8_192) {
      return NextResponse.json({ detail: "Request is too large." }, { status: 413 });
    }
  } catch {
    return NextResponse.json({ detail: "Could not read the setup request." }, { status: 400 });
  }

  let payload: unknown;
  try {
    payload = JSON.parse(raw);
  } catch {
    return NextResponse.json({ detail: "Invalid JSON request." }, { status: 400 });
  }

  if (!payload || typeof payload !== "object") {
    return NextResponse.json({ detail: "Invalid setup details." }, { status: 400 });
  }
  const body = payload as Record<string, unknown>;
  const full_name = typeof body.full_name === "string" ? body.full_name.trim() : "";
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body.password === "string" ? body.password : "";
  const suppliedSetupCode = typeof body.setup_code === "string" ? body.setup_code : "";

  if (email !== "syedshahriyarcer@gmail.com") {
    return NextResponse.json({ detail: "Only the designated RAHGO Super Admin email can be used for initial setup." }, { status: 403 });
  }
  const suppliedCodeBuffer = Buffer.from(suppliedSetupCode);
  const expectedCodeBuffer = Buffer.from(ownerSetupCode);
  if (suppliedCodeBuffer.length !== expectedCodeBuffer.length || !timingSafeEqual(suppliedCodeBuffer, expectedCodeBuffer)) {
    return NextResponse.json({ detail: "The one-time owner setup code is incorrect." }, { status: 403 });
  }
  if (full_name.length < 2 || full_name.length > 180) {
    return NextResponse.json({ detail: "Enter your full name." }, { status: 422 });
  }
  if (password.length < 12 || password.length > 128 ||
      !/[a-z]/.test(password) || !/[A-Z]/.test(password) || !/[0-9]/.test(password)) {
    return NextResponse.json({ detail: "Use 12–128 characters with upper-case, lower-case and numeric characters." }, { status: 422 });
  }

  try {
    const upstream = await fetch(apiBase + "/api/v1/admin/auth/bootstrap", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Accept": "application/json",
        "Origin": "https://rahgo.vercel.app",
        "x-rahgo-bootstrap-token": bootstrapToken,
      },
      body: JSON.stringify({ full_name, email, password }),
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
    });
    const data = await upstream.json().catch(() => ({}));
    if (!upstream.ok) {
      const detail = typeof data.detail === "string" ? data.detail : "Initial administrator setup could not be completed.";
      return NextResponse.json({ detail }, { status: upstream.status });
    }
    return NextResponse.json({
      created: true,
      email: "syedshahriyarcer@gmail.com",
      next_step: "Your Super Admin account was created. Sign in and immediately enable authenticator-based MFA.",
    }, { status: 201 });
  } catch {
    return NextResponse.json({ detail: "The RAHGO API could not be reached. No administrator account was created." }, { status: 502 });
  }
}

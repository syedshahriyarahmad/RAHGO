import * as SecureStore from "expo-secure-store";

const TOKEN_KEY = "rahgo.mobile.access-token";
const API_BASE = (process.env.EXPO_PUBLIC_RAHGO_API_URL || "").replace(/\/$/, "");

export class ApiError extends Error {
  status: number;
  detail?: string;
  constructor(message: string, status: number, detail?: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.detail = detail;
  }
}

export function isApiConfigured() {
  return /^https:\/\//i.test(API_BASE);
}

export async function saveAccessToken(token: string) {
  await SecureStore.setItemAsync(TOKEN_KEY, token, {
    keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK,
  });
}

export async function readAccessToken() {
  return SecureStore.getItemAsync(TOKEN_KEY);
}

export async function clearAccessToken() {
  await SecureStore.deleteItemAsync(TOKEN_KEY);
}

export async function api<T>(path: string, options: RequestInit = {}, authenticated = true): Promise<T> {
  if (!isApiConfigured()) throw new ApiError("The RAHGO API URL is not configured for this app.", 503);
  const token = authenticated ? await readAccessToken() : null;
  const headers = new Headers(options.headers || {});
  headers.set("Accept", "application/json");
  if (options.body && !(options.body instanceof FormData)) headers.set("Content-Type", "application/json");
  if (token) headers.set("Authorization", "Bearer " + token);

  let response: Response;
  try {
    response = await fetch(API_BASE + path, { ...options, headers });
  } catch (error) {
    const host = (() => {
      try { return new URL(API_BASE).host; } catch { return "the configured API"; }
    })();
    const reason = error instanceof Error ? error.message : "Network request failed";
    throw new ApiError(
      "Could not connect to RAHGO API at " + host + ". Check the service status and your internet connection. " + reason,
      0,
    );
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const detail = typeof data.detail === "string" ? data.detail : undefined;
    throw new ApiError(detail || "RAHGO returned HTTP " + response.status + ".", response.status, detail);
  }
  return data as T;
}

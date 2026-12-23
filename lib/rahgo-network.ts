/**
 * Adds actionable diagnostics to browser requests when the browser cannot
 * establish a usable connection (network, failed serverless invocation, or CORS).
 * HTTP error responses are returned unchanged for each caller to handle.
 */
export async function fetchWithNetworkDiagnostics(
  input: RequestInfo | URL,
  init?: RequestInit,
): Promise<Response> {
  try {
    return await fetch(input, init);
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "name" in error &&
      (error as { name?: string }).name === "AbortError"
    ) {
      throw error;
    }
    if (error instanceof TypeError) {
      const rawUrl =
        typeof input === "string"
          ? input
          : input instanceof URL
            ? input.href
            : input.url;
      let host = "";
      try {
        host = new URL(rawUrl, typeof window !== "undefined" ? window.location.origin : undefined).host;
      } catch {
        // Keep the diagnostic useful even when the request URL is malformed.
      }
      throw new Error(
        "The browser could not connect to " +
          (host ? host + " " : "the configured RAHGO service ") +
          "or its response was blocked by CORS. The service may be unavailable, its deployment may have crashed, or its CORS allowlist may not include this website. Check the service health endpoint and exact website origin.",
      );
    }
    throw error;
  }
}

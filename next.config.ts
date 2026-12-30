import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  async rewrites() {
    // Keep browser API calls on the website origin so HttpOnly session
    // cookies work with SameSite=Lax in Safari and other strict browsers.
    // The upstream is server-only and differs between production and staging.
    const apiUpstream = process.env.RAHGO_API_UPSTREAM_URL?.replace(/\\/+$/, "");
    if (!apiUpstream) return [];
    return [
      {
        source: "/api/v1/:path*",
        destination: `${apiUpstream}/api/v1/:path*`,
      },
    ];
  },
  async redirects() {
    return [
      { source: "/database-architecture", destination: "/platform-architecture", permanent: true },
      { source: "/api-reference", destination: "/platform-architecture", permanent: true },
      { source: "/search-architecture", destination: "/platform-architecture", permanent: true }
    ];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
          { key: "X-Permitted-Cross-Domain-Policies", value: "none" },
          { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" }
        ]
      }
    ];
  }
};

export default nextConfig;

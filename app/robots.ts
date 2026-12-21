import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [
        "/admin",
        "/dashboard",
        "/user",
        "/organization/dashboard",
        "/organization/login",
        "/login",
        "/register",
        "/forgot-password",
        "/verify-email",
        "/search"
      ]
    },
    sitemap: "https://rahgo.vercel.app/sitemap.xml"
  };
}

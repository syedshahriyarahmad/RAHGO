import type { MetadataRoute } from "next";

const base = "https://rahgo.vercel.app";
const publicRoutes = [
  "", "/explore", "/how-it-works", "/about", "/contact", "/help", "/faq",
  "/guides", "/pricing", "/organizations", "/submit-opportunity",
  "/platform-architecture",
  "/jobs", "/remote-jobs", "/scholarships", "/internships", "/fellowships",
  "/research", "/grants", "/competitions", "/conferences", "/volunteering",
  "/courses", "/apprenticeships", "/startup-funding", "/awards",
  "/youth-exchange", "/teaching", "/creative", "/sports"
];

export default function sitemap(): MetadataRoute.Sitemap {
  return publicRoutes.map((path) => ({
    url: base + path,
    lastModified: new Date("2026-12-21T00:00:00.000Z"),
    changeFrequency: path === "" ? "daily" : "weekly",
    priority: path === "" ? 1 : path === "/explore" ? 0.9 : 0.7
  }));
}

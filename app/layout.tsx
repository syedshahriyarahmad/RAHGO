import type { Metadata, Viewport } from "next";
import React from "react";
import "./globals.css";
import { SiteAssistants } from "@/components/site-assistants";

export const metadata: Metadata = {
  metadataBase: new URL("https://rahgo.vercel.app"),
  title: {
    default: "RAHGO — One Search. A World of Opportunities.",
    template: "%s | RAHGO"
  },
  description: "Discover scholarships, jobs, internships, research, grants and more. Review original provider information and apply through official channels.",
  applicationName: "RAHGO",
  openGraph: {
    type: "website",
    siteName: "RAHGO",
    title: "RAHGO — One Search. A World of Opportunities.",
    description: "Discover global opportunities with a clear path to original provider sources."
  },
  twitter: {
    card: "summary",
    title: "RAHGO — One Search. A World of Opportunities.",
    description: "Discover global opportunities and continue through official provider channels."
  },
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true, "max-snippet": -1, "max-image-preview": "large", "max-video-preview": -1 }
  }
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#14213D"
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}<SiteAssistants /></body>
    </html>
  );
}

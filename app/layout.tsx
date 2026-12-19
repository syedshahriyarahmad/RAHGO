import "./globals.css";
import React from "react";

export const metadata = {
  title: "RAHGO — One Search. A World of Opportunities.",
  description:
    "Discover scholarships, jobs, internships, fellowships, grants, research and more through original sources.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return React.createElement(
    "html",
    { lang: "en" },
    React.createElement("body", null, children)
  );
}

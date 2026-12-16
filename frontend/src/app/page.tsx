import type { Metadata } from "next";

import { HomeChecker } from "@/components/home-checker";
import { absoluteUrl } from "@/lib/site";

export const metadata: Metadata = {
  title: "IsItBrand — Check a username across Instagram, X, YouTube, and GitHub",
  description:
    "Check whether a username appears to be in use across YouTube, Instagram, X, and GitHub. Free to search, no account needed. Results are estimates, not registration guarantees.",
  alternates: { canonical: absoluteUrl("/") },
  openGraph: {
    title: "IsItBrand — One name. Every platform.",
    description:
      "Check a username across YouTube, Instagram, X, and GitHub without creating an account.",
    url: absoluteUrl("/"),
    siteName: "IsItBrand",
    type: "website",
  },
};

export default function Home() {
  return <HomeChecker />;
}

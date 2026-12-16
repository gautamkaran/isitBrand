import type { Metadata } from "next";
import Link from "next/link";

import { InfoPage, InfoSection } from "@/components/info-page";
import { absoluteUrl } from "@/lib/site";

export const metadata: Metadata = {
  title: "About IsItBrand — a clearer start for your next name",
  description:
    "IsItBrand checks whether a username appears to be in use across YouTube, Instagram, X, and GitHub. It is a free estimate, not a registration guarantee.",
  alternates: { canonical: absoluteUrl("/about") },
  openGraph: {
    title: "About IsItBrand",
    description:
      "A free username checker for creators and small brands. Results are estimates, not guarantees.",
    url: absoluteUrl("/about"),
    siteName: "IsItBrand",
    type: "website",
  },
};

export default function AboutPage() {
  return (
    <InfoPage
      eyebrow="About"
      intro="IsItBrand helps a person choose a name for a new creator profile or small business brand without hopping between four tabs and hoping for the best."
      title="One name, checked across the places it needs to live."
    >
      <InfoSection title="What the checker does">
        <p>
          You type a username, choose the platforms that matter, and see a
          separate result for each one. Every result shows a status, a short
          explanation, the check time, and a link to the public profile page when
          one exists.
        </p>
        <p>
          Searching stays free and does not require an account. Accounts exist
          only so you can save candidates, revisit them, organize them, and
          recheck them later.
        </p>
      </InfoSection>

      <InfoSection title="What a result means">
        <p>
          <strong className="text-stone-800">Taken</strong> means evidence of a
          matching public account was found.{" "}
          <strong className="text-stone-800">Likely available</strong> means no
          matching account was found, but the platform may still reserve the
          name. <strong className="text-stone-800">Unknown</strong> means the
          check was blocked or inconclusive, so we never present it as available.
        </p>
        <p>
          A result is an estimate, not a guarantee that a username can be
          registered. Always confirm directly with the platform before you build
          a brand around a name.
        </p>
      </InfoSection>

      <InfoSection title="How checks are made">
        <p>
          We use fixed, approved public endpoints and documented methods. We do
          not bypass access controls or anti-bot protections, and we never fetch
          a URL supplied by the browser. When a platform cannot be checked
          reliably, the result is Unknown instead of a misleading answer.
        </p>
        <p>
          Anonymous searches are not stored as search history. Read more in the{" "}
          <Link
            className="font-semibold text-amber-800 underline-offset-4 hover:underline"
            href="/privacy"
          >
            privacy notes
          </Link>
          .
        </p>
      </InfoSection>

      <InfoSection title="Where it is heading">
        <p>
          The current version covers YouTube, Instagram, X, and GitHub, plus
          saved usernames with collections, tags, recheck, export, and delete.
          Notifications, domain checks, and team workspaces are later ideas, not
          current promises.
        </p>
      </InfoSection>
    </InfoPage>
  );
}

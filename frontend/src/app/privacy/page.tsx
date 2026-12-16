import type { Metadata } from "next";

import { InfoPage, InfoSection } from "@/components/info-page";
import { absoluteUrl } from "@/lib/site";

export const metadata: Metadata = {
  title: "IsItBrand privacy — what is stored and what is not",
  description:
    "What IsItBrand stores for accounts and saved usernames, how sessions and cookies work, and what is not collected from anonymous searches.",
  alternates: { canonical: absoluteUrl("/privacy") },
  openGraph: {
    title: "IsItBrand privacy",
    description:
      "What is stored for accounts and saved usernames, and what anonymous searches never record.",
    url: absoluteUrl("/privacy"),
    siteName: "IsItBrand",
    type: "website",
  },
};

export default function PrivacyPage() {
  return (
    <InfoPage
      eyebrow="Privacy"
      intro="This page describes what the current build stores, why it stores it, and what it deliberately does not collect."
      title="Search freely. Save only what you choose."
    >
      <InfoSection title="Anonymous searches">
        <p>
          A search does not require an account, and anonymous searches are not
          saved as search history. The API keeps a short-lived in-memory cache of
          clear platform results so repeated checks are cheap; that cache is not
          tied to a visitor and expires quickly.
        </p>
      </InfoSection>

      <InfoSection title="Account data">
        <ul className="list-disc space-y-2 pl-5">
          <li>Your email address, normalized for sign-in.</li>
          <li>
            A scrypt password hash. Passwords are never stored or logged in plain
            text.
          </li>
          <li>Account timestamps and an optional email-verification timestamp.</li>
        </ul>
      </InfoSection>

      <InfoSection title="Sessions and cookies">
        <p>
          Signing in creates a random session token. The browser receives it in an{" "}
          <code className="rounded bg-stone-100 px-1 py-0.5 text-xs">
            HttpOnly
          </code>{" "}
          cookie marked{" "}
          <code className="rounded bg-stone-100 px-1 py-0.5 text-xs">
            SameSite=Lax
          </code>
          , and the server stores only a SHA-256 hash of that token with an
          expiry. The cookie is marked Secure in production. There are no
          advertising or analytics cookies in this build.
        </p>
      </InfoSection>

      <InfoSection title="Saved usernames">
        <p>
          When you save a username, we store the username, the platforms you
          selected, an optional collection name, tags, the latest check results
          and check time, and timestamps. Saved items are scoped to your account:
          another signed-in user cannot list, recheck, edit, export, or delete
          them.
        </p>
      </InfoSection>

      <InfoSection title="Your controls">
        <p>
          The saved page lets you export a JSON copy of your saved items and
          delete individual items. Deleting a saved item removes it from your
          account. Full account deletion is not part of this build yet.
        </p>
      </InfoSection>

      <InfoSection title="Secrets and logs">
        <p>
          Platform credentials such as an optional GitHub token stay on the
          server and are never sent to the browser. We avoid logging passwords,
          session tokens, and unnecessary personal or search data.
        </p>
      </InfoSection>
    </InfoPage>
  );
}

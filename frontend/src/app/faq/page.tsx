import type { Metadata } from "next";
import Link from "next/link";

import { InfoPage, InfoSection } from "@/components/info-page";
import { absoluteUrl } from "@/lib/site";

export const metadata: Metadata = {
  title: "IsItBrand FAQ — how username checks work",
  description:
    "Answers about username statuses, why Instagram and X may return Unknown, whether results are guaranteed, and why an account is only needed to save names.",
  alternates: { canonical: absoluteUrl("/faq") },
  openGraph: {
    title: "IsItBrand FAQ",
    description:
      "How the username checker works, what each status means, and what an account is for.",
    url: absoluteUrl("/faq"),
    siteName: "IsItBrand",
    type: "website",
  },
};

const questions = [
  {
    question: "Do I need an account to check a username?",
    answer:
      "No. Searching is free and works without signing in. An account is only needed to save a username so you can revisit, organize, recheck, or export it later.",
  },
  {
    question: "Is a result a guarantee that I can register the name?",
    answer:
      "No. A result is an estimate. A platform may reserve a name, restrict automated checks, or return incomplete information. Confirm directly with each platform before you commit to a name.",
  },
  {
    question: "What does each status mean?",
    answer:
      "Taken means a matching public profile appears to exist. Likely available means no matching profile was found, but the name may still be reserved. Unknown means the check was blocked or inconclusive. Invalid format means the username does not meet that platform's known rules.",
  },
  {
    question: "Why do Instagram and X sometimes show Unknown?",
    answer:
      "Those platforms do not offer a documented public lookup we can use reliably. Rather than guess from a failed request, we validate the format and return Unknown until a permitted method is confirmed.",
  },
  {
    question: "How current is a saved check?",
    answer:
      "Saved items keep the results from their last check. Choose Recheck on the saved page to run the platforms again; old snapshots are never treated as current.",
  },
  {
    question: "Can I export or delete my saved data?",
    answer:
      "Yes. The saved page offers a JSON export and per-item delete. Deleting a saved item removes it from your account.",
  },
  {
    question: "Where can I read about privacy?",
    answer:
      "See the privacy page for what is stored, what is not, and how sessions and cookies work.",
  },
];

export default function FaqPage() {
  return (
    <InfoPage
      eyebrow="FAQ"
      intro="Short answers about the checker, the statuses it shows, and what an account is used for."
      title="Questions people ask before choosing a name."
    >
      {questions.map((item) => (
        <InfoSection key={item.question} title={item.question}>
          <p>{item.answer}</p>
        </InfoSection>
      ))}

      <p className="text-sm leading-6 text-stone-600">
        Still unsure? Read the{" "}
        <Link
          className="font-semibold text-amber-800 underline-offset-4 hover:underline"
          href="/about"
        >
          about page
        </Link>{" "}
        or check the{" "}
        <Link
          className="font-semibold text-amber-800 underline-offset-4 hover:underline"
          href="/privacy"
        >
          privacy notes
        </Link>
        .
      </p>
    </InfoPage>
  );
}

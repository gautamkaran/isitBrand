import type { Metadata } from "next";
import type { ReactNode } from "react";

import { SiteHeader } from "@/components/site-header";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-[#fbfaf7] text-stone-900">
      <SiteHeader />
      <main className="mx-auto flex w-full max-w-md flex-col px-5 pb-20 pt-8 sm:px-8">
        {children}
      </main>
    </div>
  );
}

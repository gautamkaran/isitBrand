import type { ReactNode } from "react";

import { SiteFooter } from "./site-footer";
import { SiteHeader } from "./site-header";

export function InfoPage({
  eyebrow,
  title,
  intro,
  children,
}: {
  eyebrow: string;
  title: string;
  intro: string;
  children: ReactNode;
}) {
  return (
    <div className="min-h-screen bg-[#fbfaf7] text-stone-900">
      <SiteHeader />
      <main className="mx-auto w-full max-w-3xl px-5 pb-16 pt-8 sm:px-8 lg:px-12">
        <p className="text-xs font-bold uppercase tracking-[0.15em] text-amber-800">
          {eyebrow}
        </p>
        <h1 className="mt-3 text-4xl font-bold tracking-[-0.05em] text-stone-950">
          {title}
        </h1>
        <p className="mt-4 text-base leading-7 text-stone-600">{intro}</p>
        <div className="mt-10 grid gap-6">{children}</div>
      </main>
      <SiteFooter />
    </div>
  );
}

export function InfoSection({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm sm:p-6">
      <h2 className="text-lg font-bold tracking-tight text-stone-900">{title}</h2>
      <div className="mt-3 grid gap-3 text-sm leading-6 text-stone-600">
        {children}
      </div>
    </section>
  );
}

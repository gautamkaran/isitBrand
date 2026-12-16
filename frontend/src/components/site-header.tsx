"use client";

import Link from "next/link";
import { ShieldCheck } from "lucide-react";

import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth-context";

export function SiteHeader() {
  const { user, status, signOut } = useAuth();

  return (
    <header className="mx-auto flex w-full max-w-7xl items-center justify-between gap-4 px-5 py-5 sm:px-8 lg:px-12">
      <Link
        aria-label="IsItBrand home"
        className="inline-flex items-center gap-2.5 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-700 focus-visible:ring-offset-4"
        href="/"
      >
        <span className="grid size-9 place-items-center rounded-xl bg-stone-900 text-amber-300">
          <ShieldCheck aria-hidden="true" className="size-5" />
        </span>
        <span className="text-lg font-extrabold tracking-[-0.06em]">
          isit<span className="text-amber-700">brand</span>
        </span>
      </Link>

      <nav aria-label="Main navigation" className="flex items-center gap-3 sm:gap-5">
        <Link
          className="hidden rounded-md text-sm font-medium text-stone-600 transition-colors hover:text-stone-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-700 sm:inline-flex"
          href="/#how-it-works"
        >
          How it works
        </Link>
        <Link
          className="hidden rounded-md text-sm font-medium text-stone-600 transition-colors hover:text-stone-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-700 md:inline-flex"
          href="/faq"
        >
          FAQ
        </Link>

        {status === "authenticated" ? (
          <>
            <Link
              className="rounded-md text-sm font-semibold text-stone-700 transition-colors hover:text-stone-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-700"
              href="/saved"
            >
              Saved
            </Link>
            <span className="hidden max-w-[16ch] truncate text-xs font-medium text-stone-500 lg:inline">
              {user?.email}
            </span>
            <Button
              iconRight={null}
              onClick={() => void signOut()}
              size="sm"
              variant="outline"
            >
              Sign out
            </Button>
          </>
        ) : status === "anonymous" ? (
          <>
            <Link
              className="rounded-md text-sm font-medium text-stone-600 transition-colors hover:text-stone-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-700"
              href="/login"
            >
              Sign in
            </Link>
            <Button asChild iconRight={null} size="sm" variant="solid">
              <Link href="/register">Create account</Link>
            </Button>
          </>
        ) : (
          <span className="rounded-full border border-stone-200 bg-white/80 px-3 py-1.5 text-xs font-semibold text-stone-400">
            Checking session…
          </span>
        )}
      </nav>
    </header>
  );
}

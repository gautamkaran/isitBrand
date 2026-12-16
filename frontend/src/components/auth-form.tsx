"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Loader2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { ApiClientError } from "@/lib/api-client";
import { useAuth } from "@/lib/auth-context";

export function AuthForm({ mode }: { mode: "login" | "register" }) {
  const { status, signIn, signUp } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const isRegister = mode === "register";

  // Only same-site relative paths are allowed (no open redirects).
  const requestedNext = searchParams.get("next");
  const destination =
    requestedNext &&
    requestedNext.startsWith("/") &&
    !requestedNext.startsWith("//")
      ? requestedNext
      : "/saved";

  useEffect(() => {
    if (status === "authenticated") {
      router.replace(destination);
    }
  }, [status, router, destination]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      if (isRegister) {
        await signUp(email, password);
      } else {
        await signIn(email, password);
      }
      router.push(destination);
    } catch (caught) {
      setError(
        caught instanceof ApiClientError
          ? caught.message
          : "Something went wrong. Please try again.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form
      className="w-full rounded-[1.75rem] border border-stone-200 bg-white p-6 shadow-[0_24px_70px_-38px_rgba(74,54,24,0.28)] sm:p-8"
      noValidate
      onSubmit={handleSubmit}
    >
      <h1 className="text-2xl font-bold tracking-tight text-stone-950">
        {isRegister ? "Create your account" : "Welcome back"}
      </h1>
      <p className="mt-2 text-sm leading-6 text-stone-600">
        {isRegister
          ? "Accounts are only needed to save usernames. Searching stays free."
          : "Sign in to view and manage your saved usernames."}
      </p>

      <label
        className="mt-6 block text-sm font-semibold text-stone-800"
        htmlFor="email"
      >
        Email
      </label>
      <input
        autoComplete="email"
        className="mt-2 h-12 w-full rounded-xl border border-stone-300 bg-[#fdfcf9] px-4 text-base text-stone-900 outline-none transition-colors focus:border-amber-600 focus:ring-4 focus:ring-amber-600/10"
        id="email"
        name="email"
        onChange={(event) => setEmail(event.target.value)}
        placeholder="you@example.com"
        required
        type="email"
        value={email}
      />

      <label
        className="mt-4 block text-sm font-semibold text-stone-800"
        htmlFor="password"
      >
        Password
      </label>
      <input
        autoComplete={isRegister ? "new-password" : "current-password"}
        className="mt-2 h-12 w-full rounded-xl border border-stone-300 bg-[#fdfcf9] px-4 text-base text-stone-900 outline-none transition-colors focus:border-amber-600 focus:ring-4 focus:ring-amber-600/10"
        id="password"
        minLength={8}
        name="password"
        onChange={(event) => setPassword(event.target.value)}
        placeholder="At least 8 characters"
        required
        type="password"
        value={password}
      />

      {error ? (
        <p
          className="mt-4 rounded-lg bg-red-50 px-3.5 py-2.5 text-sm font-medium text-red-800"
          role="alert"
        >
          {error}
        </p>
      ) : null}

      <Button
        className="mt-6 h-12 w-full"
        disabled={submitting}
        iconRight={null}
        type="submit"
        variant="solid"
      >
        {submitting ? (
          <>
            <Loader2 aria-hidden="true" className="size-4 animate-spin" />
            {isRegister ? "Creating account" : "Signing in"}
          </>
        ) : isRegister ? (
          "Create account"
        ) : (
          "Sign in"
        )}
      </Button>

      <p className="mt-5 text-center text-sm text-stone-600">
        {isRegister ? "Already have an account? " : "New to IsItBrand? "}
        <Link
          className="font-semibold text-amber-800 underline-offset-4 hover:underline"
          href={isRegister ? "/login" : "/register"}
        >
          {isRegister ? "Sign in" : "Create an account"}
        </Link>
      </p>
    </form>
  );
}

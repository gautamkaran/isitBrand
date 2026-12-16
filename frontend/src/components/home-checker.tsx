"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";
import Link from "next/link";
import {
  Ban,
  BookmarkPlus,
  Camera,
  Check,
  CircleAlert,
  CircleCheck,
  CircleHelp,
  Code2,
  ExternalLink,
  Loader2,
  Play,
  ShieldCheck,
  Sparkles,
  type LucideIcon,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import {
  ApiClientError,
  checkUsername,
  createSavedItem,
  type CheckResponse,
  type CheckStatus,
  type PlatformCheckResult,
} from "@/lib/api-client";
import { useAuth } from "@/lib/auth-context";
import { takePendingSave, storePendingSave } from "@/lib/pending-save";
import {
  COMMON_USERNAME_PATTERN,
  PLATFORMS,
  PLATFORM_IDS,
  normalizeUsername,
  type PlatformId,
} from "@/lib/platforms";

const platformIcons: Record<PlatformId, LucideIcon | null> = {
  youtube: Play,
  instagram: Camera,
  x: null,
  github: Code2,
};

const platformColors: Record<PlatformId, string> = {
  youtube: "bg-[#fff1ee] text-[#d72d20]",
  instagram: "bg-[#fff0f5] text-[#be185d]",
  x: "bg-[#f0efed] text-[#161616]",
  github: "bg-[#efeee9] text-[#24292f]",
};

const statusMeta: Record<
  CheckStatus,
  { label: string; badge: string; icon: LucideIcon }
> = {
  taken: {
    label: "Taken",
    badge: "border-rose-200 bg-rose-50 text-rose-700",
    icon: CircleAlert,
  },
  likely_available: {
    label: "Likely available",
    badge: "border-emerald-200 bg-emerald-50 text-emerald-700",
    icon: CircleCheck,
  },
  unknown: {
    label: "Unknown",
    badge: "border-stone-200 bg-stone-100 text-stone-600",
    icon: CircleHelp,
  },
  invalid_format: {
    label: "Invalid format",
    badge: "border-red-200 bg-red-50 text-red-700",
    icon: Ban,
  },
};

const initialSelection: PlatformId[] = [...PLATFORM_IDS];
const DEBOUNCE_MS = 500;

function PlatformMark({ platformId }: { platformId: PlatformId }) {
  if (platformId === "x") {
    return (
      <span aria-hidden="true" className="text-sm font-bold leading-none">
        X
      </span>
    );
  }

  const Icon = platformIcons[platformId];
  if (!Icon) {
    return null;
  }

  return <Icon aria-hidden="true" className="size-[18px]" strokeWidth={2} />;
}

function PlatformIcon({
  platformId,
  selected = false,
}: {
  platformId: PlatformId;
  selected?: boolean;
}) {
  return (
    <span
      className={`grid size-8 shrink-0 place-items-center rounded-xl ${
        selected ? platformColors[platformId] : "bg-white text-stone-700"
      }`}
    >
      <PlatformMark platformId={platformId} />
    </span>
  );
}

function formatCheckedAt(checkedAt: string): string {
  return new Date(checkedAt).toLocaleString([], {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function ResultRow({ result }: { result: PlatformCheckResult }) {
  const platform = PLATFORMS.find(({ id }) => id === result.platform);
  const meta = statusMeta[result.status];
  const StatusIcon = meta.icon;

  return (
    <li className="flex flex-col gap-3 rounded-xl border border-stone-200/80 px-3 py-3">
      <div className="flex items-center gap-3">
        <PlatformIcon platformId={result.platform} selected />
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold text-stone-800">
            {platform?.name ?? result.platform}
          </span>
          <span
            className={`mt-1 inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${meta.badge}`}
          >
            <StatusIcon aria-hidden="true" className="size-3" />
            {meta.label}
          </span>
        </span>
        {result.checkedAt ? (
          <span className="shrink-0 text-[11px] font-medium text-stone-400">
            {formatCheckedAt(result.checkedAt)}
          </span>
        ) : null}
      </div>

      <p className="text-xs leading-5 text-stone-600">{result.message}</p>

      {result.profileUrl ? (
        <a
          className="inline-flex w-fit items-center gap-1 text-xs font-semibold text-amber-800 underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-700 focus-visible:ring-offset-2"
          href={result.profileUrl}
          rel="noopener noreferrer"
          target="_blank"
        >
          View profile
          <ExternalLink aria-hidden="true" className="size-3" />
        </a>
      ) : null}
    </li>
  );
}

function SaveControls({
  username,
  platforms,
}: {
  username: string;
  platforms: PlatformId[];
}) {
  const { status } = useAuth();
  const [state, setState] = useState<"idle" | "saving" | "saved" | "error">(
    "idle",
  );
  const [message, setMessage] = useState<string | null>(null);

  if (status === "loading") {
    return null;
  }

  if (status !== "authenticated") {
    function rememberCheck() {
      storePendingSave({ username, platforms });
    }

    return (
      <div className="flex flex-wrap items-center gap-2">
        <Button
          asChild
          iconRight={null}
          onClick={rememberCheck}
          size="sm"
          variant="outline"
        >
          <Link href="/login?next=/">Sign in</Link>
        </Button>
        <Button
          asChild
          iconRight={null}
          onClick={rememberCheck}
          size="sm"
          variant="solid"
        >
          <Link href="/register?next=/">Create account</Link>
        </Button>
      </div>
    );
  }

  async function save() {
    setState("saving");
    setMessage(null);

    try {
      await createSavedItem({ username, platforms });
      setState("saved");
    } catch (caught) {
      if (
        caught instanceof ApiClientError &&
        caught.code === "SAVED_USERNAME_EXISTS"
      ) {
        setState("saved");
        setMessage("Already saved");
        return;
      }
      setState("error");
      setMessage(
        caught instanceof Error
          ? caught.message
          : "This username could not be saved.",
      );
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {state === "saved" ? (
        <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700">
          <Check aria-hidden="true" className="size-3.5" />
          {message ?? "Saved"}
          <Link
            className="underline underline-offset-2 hover:no-underline"
            href="/saved"
          >
            View
          </Link>
        </span>
      ) : (
        <Button
          disabled={state === "saving"}
          iconRight={null}
          onClick={() => void save()}
          size="sm"
          variant="outline"
        >
          {state === "saving" ? (
            <Loader2 aria-hidden="true" className="size-4 animate-spin" />
          ) : (
            <BookmarkPlus aria-hidden="true" className="size-4" />
          )}
          Save username
        </Button>
      )}
      {state === "error" && message ? (
        <span className="text-xs font-medium text-red-700" role="alert">
          {message}
        </span>
      ) : null}
    </div>
  );
}

export function HomeChecker() {
  const [username, setUsername] = useState("");
  const [selectedPlatforms, setSelectedPlatforms] =
    useState<PlatformId[]>(initialSelection);
  const [response, setResponse] = useState<CheckResponse | null>(null);
  const [status, setStatus] = useState<"idle" | "loading" | "ready" | "error">(
    "idle",
  );
  const [error, setError] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const lastCheckedKeyRef = useRef("");

  const runCheck = useCallback(
    async (candidate: string, platforms: PlatformId[]) => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      setStatus("loading");
      setError(null);

      try {
        const data = await checkUsername(
          { username: candidate, platforms },
          controller.signal,
        );
        if (controller.signal.aborted) {
          return;
        }
        setResponse(data);
        setStatus("ready");
      } catch (caught) {
        if (
          controller.signal.aborted ||
          (caught instanceof DOMException && caught.name === "AbortError")
        ) {
          return;
        }
        setResponse(null);
        setStatus("error");
        setError(
          caught instanceof Error && caught.message
            ? caught.message
            : "The username check could not be completed. Please try again.",
        );
      }
    },
    [],
  );

  // Automatically re-check 500 ms after the username or platform selection
  // settles, cancelling any stale request.
  useEffect(() => {
    abortRef.current?.abort();

    const candidate = normalizeUsername(username);
    const key = `${candidate.toLowerCase()}|${[...selectedPlatforms]
      .sort()
      .join(",")}`;

    if (
      !COMMON_USERNAME_PATTERN.test(candidate) ||
      selectedPlatforms.length === 0
    ) {
      // Handlers already reset results; nothing to auto-check yet.
      return;
    }

    const timer = setTimeout(() => {
      if (lastCheckedKeyRef.current === key) {
        return;
      }
      lastCheckedKeyRef.current = key;
      void runCheck(candidate, selectedPlatforms);
    }, DEBOUNCE_MS);

    return () => clearTimeout(timer);
  }, [username, selectedPlatforms, runCheck]);

  useEffect(() => () => abortRef.current?.abort(), []);

  // A visitor who chose Sign in or Create account comes back here with the
  // pending check kept in sessionStorage. Restore it, then the debounce effect
  // above runs the check again automatically.
  useEffect(() => {
    const draft = takePendingSave();
    if (!draft) {
      return;
    }

    const timer = window.setTimeout(() => {
      setUsername(draft.username);
      setSelectedPlatforms(draft.platforms);
      lastCheckedKeyRef.current = "";
    }, 0);

    return () => window.clearTimeout(timer);
  }, []);

  function resetResults() {
    abortRef.current?.abort();
    lastCheckedKeyRef.current = "";
    setResponse(null);
    setStatus("idle");
  }

  function handleUsernameChange(value: string) {
    setUsername(value);
    setError(null);
    resetResults();
  }

  function togglePlatform(platformId: PlatformId) {
    setSelectedPlatforms((current) =>
      current.includes(platformId)
        ? current.filter((id) => id !== platformId)
        : PLATFORMS.filter(
            ({ id }) => current.includes(id) || id === platformId,
          ).map(({ id }) => id),
    );
    setError(null);
    resetResults();
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const candidate = normalizeUsername(username);
    if (!COMMON_USERNAME_PATTERN.test(candidate)) {
      setError("Enter 1–39 letters, numbers, periods, underscores, or hyphens.");
      setResponse(null);
      setStatus("idle");
      return;
    }

    if (selectedPlatforms.length === 0) {
      setError("Choose at least one platform to continue.");
      setResponse(null);
      setStatus("idle");
      return;
    }

    setUsername(candidate);
    setError(null);
    lastCheckedKeyRef.current = `${candidate.toLowerCase()}|${[
      ...selectedPlatforms,
    ]
      .sort()
      .join(",")}`;
    void runCheck(candidate, selectedPlatforms);
  }

  const isLoading = status === "loading";

  return (
    <main className="min-h-screen bg-[#fbfaf7] text-stone-900">
      <SiteHeader />

      <section
        aria-labelledby="hero-title"
        className="relative isolate mx-auto grid w-full max-w-7xl gap-12 px-5 pb-20 pt-10 sm:px-8 sm:pt-14 lg:grid-cols-[0.88fr_1.12fr] lg:items-center lg:gap-16 lg:px-12 lg:pb-28 lg:pt-16"
        id="top"
      >
        <div className="pointer-events-none absolute -left-36 top-12 -z-10 size-80 rounded-full bg-amber-200/30 blur-3xl" />
        <div className="pointer-events-none absolute right-8 top-6 -z-10 size-72 rounded-full bg-orange-100/70 blur-3xl" />

        <div className="mx-auto w-full max-w-xl lg:mx-0">
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-amber-200/80 bg-white/80 px-3.5 py-2 text-xs font-semibold text-stone-700 shadow-sm shadow-amber-950/[0.03]">
            <Sparkles aria-hidden="true" className="size-3.5 text-amber-700" />
            A clearer start for your next big idea
          </div>
          <h1
            className="max-w-[13ch] text-5xl font-extrabold leading-[1.02] tracking-[-0.075em] text-stone-950 sm:text-6xl lg:text-[4.5rem]"
            id="hero-title"
          >
            One name.
            <br />
            <span className="text-amber-700">Every platform.</span>
          </h1>
          <p className="mt-6 max-w-lg text-base leading-7 text-stone-600 sm:text-lg sm:leading-8">
            Find a username that feels like yours. Check it across the places
            your brand belongs — without creating an account.
          </p>

          <div className="mt-7 flex flex-wrap gap-x-5 gap-y-2 text-xs font-medium text-stone-600 sm:text-sm">
            <span className="inline-flex items-center gap-2">
              <Check aria-hidden="true" className="size-4 text-emerald-700" />
              No account needed
            </span>
            <span className="inline-flex items-center gap-2">
              <Check aria-hidden="true" className="size-4 text-emerald-700" />
              You choose the platforms
            </span>
          </div>
        </div>

        <div className="mx-auto w-full max-w-2xl">
          <form
            aria-label="Check a username"
            className="rounded-[1.75rem] border border-stone-200/90 bg-white p-5 shadow-[0_24px_70px_-38px_rgba(74,54,24,0.28)] sm:p-7"
            onSubmit={handleSubmit}
            noValidate
          >
            <div className="mb-5 flex items-start justify-between gap-4">
              <div>
                <h2 className="text-lg font-bold tracking-tight text-stone-900 sm:text-xl">
                  Check a username
                </h2>
                <p className="mt-1 text-sm leading-6 text-stone-500">
                  Choose where you want your name to show up.
                </p>
              </div>
              <span className="hidden rounded-lg bg-stone-100 px-2.5 py-1.5 font-mono text-[11px] font-medium text-stone-500 sm:inline-flex">
                4 platforms
              </span>
            </div>

            <label
              className="mb-2 block text-sm font-semibold text-stone-800"
              htmlFor="username"
            >
              Your username
            </label>
            <div className="flex flex-col gap-3 sm:flex-row">
              <div className="flex min-w-0 flex-1 items-center rounded-xl border border-stone-300 bg-[#fdfcf9] px-4 transition-colors focus-within:border-amber-600 focus-within:ring-4 focus-within:ring-amber-600/10">
                <span
                  aria-hidden="true"
                  className="mr-2 select-none text-base font-semibold text-stone-400"
                >
                  @
                </span>
                <input
                  autoCapitalize="none"
                  autoComplete="off"
                  autoCorrect="off"
                  className="h-12 min-w-0 flex-1 bg-transparent text-base font-medium text-stone-900 outline-none placeholder:font-normal placeholder:text-stone-400"
                  id="username"
                  maxLength={40}
                  name="username"
                  onChange={(event) => handleUsernameChange(event.target.value)}
                  placeholder="yourbrand"
                  spellCheck={false}
                  value={username}
                />
              </div>
              <Button
                className="h-12 w-full px-5 sm:w-auto"
                type="submit"
                variant="solid"
              >
                {isLoading ? (
                  <>
                    <Loader2 aria-hidden="true" className="size-4 animate-spin" />
                    Checking
                  </>
                ) : (
                  "Check names"
                )}
              </Button>
            </div>

            <fieldset className="mt-6">
              <legend className="mb-3 text-xs font-semibold uppercase tracking-[0.12em] text-stone-500">
                Select platforms
              </legend>
              <div className="grid grid-cols-2 gap-2">
                {PLATFORMS.map((platform) => {
                  const checked = selectedPlatforms.includes(platform.id);

                  return (
                    <label
                      className={`group relative flex min-h-14 cursor-pointer items-center gap-1.5 rounded-xl border px-2 py-2 transition-colors duration-200 focus-within:ring-2 focus-within:ring-amber-700 focus-within:ring-offset-2 ${
                        checked
                          ? "border-amber-300 bg-amber-50/80"
                          : "border-stone-200 bg-white hover:border-stone-300 hover:bg-stone-50"
                      }`}
                      key={platform.id}
                    >
                      <input
                        checked={checked}
                        className="peer sr-only"
                        onChange={() => togglePlatform(platform.id)}
                        type="checkbox"
                        value={platform.id}
                      />
                      <PlatformIcon
                        platformId={platform.id}
                        selected={checked}
                      />
                      <span className="min-w-0 flex-1 truncate text-xs font-semibold text-stone-700">
                        {platform.name}
                      </span>
                      <span
                        aria-hidden="true"
                        className={`grid size-4 shrink-0 place-items-center rounded-full border transition-colors ${
                          checked
                            ? "border-amber-700 bg-amber-700 text-white"
                            : "border-stone-300 bg-white text-transparent"
                        }`}
                      >
                        <Check className="size-2.5" strokeWidth={3} />
                      </span>
                    </label>
                  );
                })}
              </div>
            </fieldset>

            {error ? (
              <p
                className="mt-4 rounded-lg bg-red-50 px-3.5 py-2.5 text-sm font-medium text-red-800"
                role="alert"
              >
                {error}
              </p>
            ) : null}
          </form>

          {isLoading ? (
            <section
              aria-live="polite"
              className="mt-5 flex items-center gap-3 rounded-3xl border border-stone-200 bg-white/90 p-5 shadow-sm sm:p-6"
            >
              <Loader2
                aria-hidden="true"
                className="size-5 animate-spin text-amber-700"
              />
              <p className="text-sm font-medium text-stone-600">
                Checking @{normalizeUsername(username)} across the selected
                platforms…
              </p>
            </section>
          ) : null}

          {response && status === "ready" ? (
            <section
              aria-labelledby="results-title"
              aria-live="polite"
              className="mt-5 rounded-3xl border border-stone-200 bg-white/90 p-5 shadow-sm sm:p-6"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.13em] text-stone-500">
                    Check results
                  </p>
                  <h2
                    className="mt-1 text-xl font-bold tracking-tight text-stone-900"
                    id="results-title"
                  >
                    @{response.username}
                  </h2>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-stone-100 px-3 py-1.5 text-xs font-semibold text-stone-600">
                    <ShieldCheck aria-hidden="true" className="size-3.5" />
                    Live estimate
                  </span>
                  <SaveControls
                    key={`${response.username}|${response.results
                      .map((result) => result.platform)
                      .join(",")}`}
                    platforms={response.results.map(
                      (result) => result.platform,
                    )}
                    username={response.username}
                  />
                </div>
              </div>

              <p className="mt-3 rounded-xl border border-amber-200/70 bg-amber-50/70 px-3.5 py-3 text-sm leading-6 text-stone-700">
                Results are estimates, not guarantees. Confirm directly with each
                platform before you register the name.
              </p>

              <ul className="mt-4 grid gap-2 sm:grid-cols-2">
                {response.results.map((result) => (
                  <ResultRow key={result.platform} result={result} />
                ))}
              </ul>
            </section>
          ) : null}
        </div>
      </section>

      <section
        aria-labelledby="how-title"
        className="border-y border-stone-200/80 bg-white/70"
        id="how-it-works"
      >
        <div className="mx-auto max-w-7xl px-5 py-16 sm:px-8 sm:py-20 lg:px-12">
          <div className="max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-[0.15em] text-amber-800">
              Simple by design
            </p>
            <h2
              className="mt-3 text-3xl font-bold tracking-[-0.05em] text-stone-950 sm:text-4xl"
              id="how-title"
            >
              A good name deserves a clear start.
            </h2>
          </div>
          <ol className="mt-9 grid gap-4 md:grid-cols-3">
            {[
              {
                number: "01",
                title: "Enter your idea",
                description:
                  "Try a personal name, a project, or the brand you are building.",
              },
              {
                number: "02",
                title: "Choose your platforms",
                description:
                  "Focus on the places that matter to your audience and your work.",
              },
              {
                number: "03",
                title: "Review what is known",
                description:
                  "We clearly distinguish confirmed results from anything uncertain.",
              },
            ].map((step) => (
              <li
                className="rounded-2xl border border-stone-200 bg-[#fbfaf7] p-5 sm:p-6"
                key={step.number}
              >
                <span className="font-mono text-xs font-semibold text-amber-800">
                  {step.number}
                </span>
                <h3 className="mt-4 text-base font-bold text-stone-900">
                  {step.title}
                </h3>
                <p className="mt-2 text-sm leading-6 text-stone-600">
                  {step.description}
                </p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <SiteFooter />
    </main>
  );
}

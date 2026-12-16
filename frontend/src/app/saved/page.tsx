"use client";

import {
  useCallback,
  useEffect,
  useState,
  type FormEvent,
} from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Download,
  Loader2,
  Pencil,
  RefreshCw,
  Trash2,
  X,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  ApiClientError,
  deleteSavedItem,
  exportSavedItems,
  listSavedItems,
  recheckSavedItem,
  updateSavedItem,
  type CheckStatus,
  type SavedItem,
} from "@/lib/api-client";
import { useAuth } from "@/lib/auth-context";
import { PLATFORMS } from "@/lib/platforms";

const resultStyles: Record<CheckStatus, string> = {
  taken: "border-rose-200 bg-rose-50 text-rose-700",
  likely_available: "border-emerald-200 bg-emerald-50 text-emerald-700",
  unknown: "border-stone-200 bg-stone-100 text-stone-600",
  invalid_format: "border-red-200 bg-red-50 text-red-700",
};

const resultLabels: Record<CheckStatus, string> = {
  taken: "Taken",
  likely_available: "Likely available",
  unknown: "Unknown",
  invalid_format: "Invalid format",
};

function platformName(id: string): string {
  return PLATFORMS.find((platform) => platform.id === id)?.name ?? id;
}

function formatDateTime(value: string): string {
  return new Date(value).toLocaleString([], {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

export default function SavedPage() {
  const { status } = useAuth();
  const router = useRouter();

  const [items, setItems] = useState<SavedItem[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [collectionDraft, setCollectionDraft] = useState("");
  const [tagsDraft, setTagsDraft] = useState("");

  useEffect(() => {
    if (status === "anonymous") {
      router.replace("/login");
    }
  }, [status, router]);

  useEffect(() => {
    if (status !== "authenticated") {
      return;
    }

    let cancelled = false;

    async function load() {
      setLoading(true);
      setError(null);
      try {
        const page = await listSavedItems(null);
        if (!cancelled) {
          setItems(page.items);
          setNextCursor(page.nextCursor);
        }
      } catch (caught) {
        if (!cancelled) {
          setError(
            caught instanceof ApiClientError
              ? caught.message
              : "Saved usernames could not be loaded.",
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, [status, reloadKey]);

  const replaceItem = useCallback((item: SavedItem) => {
    setItems((current) =>
      current.map((existing) => (existing.id === item.id ? item : existing)),
    );
  }, []);

  async function loadMore() {
    if (!nextCursor) {
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const page = await listSavedItems(nextCursor);
      setItems((current) => [...current, ...page.items]);
      setNextCursor(page.nextCursor);
    } catch (caught) {
      setError(
        caught instanceof ApiClientError
          ? caught.message
          : "More saved usernames could not be loaded.",
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleRecheck(item: SavedItem) {
    setBusyId(item.id);
    setError(null);
    try {
      const response = await recheckSavedItem(item.id);
      replaceItem(response.item);
    } catch (caught) {
      setError(
        caught instanceof ApiClientError
          ? caught.message
          : "The recheck could not be completed.",
      );
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(item: SavedItem) {
    if (!window.confirm(`Delete saved username @${item.username}?`)) {
      return;
    }

    setBusyId(item.id);
    setError(null);
    try {
      await deleteSavedItem(item.id);
      setItems((current) =>
        current.filter((existing) => existing.id !== item.id),
      );
      if (editingId === item.id) {
        setEditingId(null);
      }
    } catch (caught) {
      setError(
        caught instanceof ApiClientError
          ? caught.message
          : "The saved username could not be deleted.",
      );
    } finally {
      setBusyId(null);
    }
  }

  function startEditing(item: SavedItem) {
    setEditingId(item.id);
    setCollectionDraft(item.collection ?? "");
    setTagsDraft(item.tags.join(", "));
  }

  async function saveEdit(event: FormEvent<HTMLFormElement>, item: SavedItem) {
    event.preventDefault();
    setBusyId(item.id);
    setError(null);

    const tags = tagsDraft
      .split(",")
      .map((tag) => tag.trim())
      .filter((tag) => tag.length > 0);

    try {
      const response = await updateSavedItem(item.id, {
        collection: collectionDraft.trim() === "" ? null : collectionDraft.trim(),
        tags,
      });
      replaceItem(response.item);
      setEditingId(null);
    } catch (caught) {
      setError(
        caught instanceof ApiClientError
          ? caught.message
          : "The saved username could not be updated.",
      );
    } finally {
      setBusyId(null);
    }
  }

  async function handleExport() {
    setError(null);
    try {
      const payload = await exportSavedItems();
      const blob = new Blob([JSON.stringify(payload, null, 2)], {
        type: "application/json",
      });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `isitbrand-saved-${new Date()
        .toISOString()
        .slice(0, 10)}.json`;
      anchor.click();
      URL.revokeObjectURL(url);
    } catch (caught) {
      setError(
        caught instanceof ApiClientError
          ? caught.message
          : "The export could not be created.",
      );
    }
  }

  return (
    <main className="mx-auto w-full max-w-5xl px-5 pb-20 pt-6 sm:px-8 lg:px-12">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.15em] text-amber-800">
            Your account
          </p>
          <h1 className="mt-2 text-3xl font-bold tracking-[-0.04em] text-stone-950 sm:text-4xl">
            Saved usernames
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-stone-600">
            Recheck availability, organize with a collection and tags, or export a
            JSON copy. Only you can see these items.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            iconRight={null}
            onClick={() => setReloadKey((key) => key + 1)}
            size="sm"
            variant="outline"
          >
            <RefreshCw aria-hidden="true" className="size-4" />
            Refresh
          </Button>
          <Button
            iconRight={null}
            onClick={() => void handleExport()}
            size="sm"
            variant="outline"
          >
            <Download aria-hidden="true" className="size-4" />
            Export JSON
          </Button>
        </div>
      </div>

      {error ? (
        <p
          className="mt-6 rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-800"
          role="alert"
        >
          {error}
        </p>
      ) : null}

      {status === "loading" || (status === "authenticated" && loading && items.length === 0) ? (
        <div className="mt-10 flex items-center gap-3 rounded-2xl border border-stone-200 bg-white/80 p-5">
          <Loader2 aria-hidden="true" className="size-5 animate-spin text-amber-700" />
          <p className="text-sm font-medium text-stone-600">
            Loading saved usernames…
          </p>
        </div>
      ) : null}

      {status === "anonymous" ? (
        <p className="mt-10 rounded-2xl border border-stone-200 bg-white/80 p-5 text-sm text-stone-600">
          Redirecting to sign in…
        </p>
      ) : null}

      {status === "authenticated" && !loading && items.length === 0 ? (
        <div className="mt-10 rounded-2xl border border-dashed border-stone-300 bg-white/70 p-8 text-center">
          <h2 className="text-lg font-bold text-stone-900">
            Nothing saved yet
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-stone-600">
            Check a username on the homepage, then choose Save username to keep
            it here.
          </p>
          <Button asChild className="mt-5" iconRight={null} variant="solid">
            <Link href="/">Check a username</Link>
          </Button>
        </div>
      ) : null}

      {items.length > 0 ? (
        <ul className="mt-8 grid gap-4">
          {items.map((item) => {
            const busy = busyId === item.id;
            const editing = editingId === item.id;

            return (
              <li
                className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm sm:p-6"
                key={item.id}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="truncate text-xl font-bold tracking-tight text-stone-900">
                      @{item.username}
                    </h2>
                    <p className="mt-1 text-xs font-medium text-stone-500">
                      {item.collection ? `Collection: ${item.collection} · ` : ""}
                      Updated {formatDateTime(item.updatedAt)}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      disabled={busy}
                      iconRight={null}
                      onClick={() => void handleRecheck(item)}
                      size="sm"
                      variant="outline"
                    >
                      {busy ? (
                        <Loader2 aria-hidden="true" className="size-4 animate-spin" />
                      ) : (
                        <RefreshCw aria-hidden="true" className="size-4" />
                      )}
                      Recheck
                    </Button>
                    <Button
                      disabled={busy}
                      iconRight={null}
                      onClick={() => startEditing(item)}
                      size="sm"
                      variant="ghost"
                    >
                      <Pencil aria-hidden="true" className="size-4" />
                      Edit
                    </Button>
                    <Button
                      disabled={busy}
                      iconRight={null}
                      onClick={() => void handleDelete(item)}
                      size="sm"
                      variant="danger"
                    >
                      <Trash2 aria-hidden="true" className="size-4" />
                      Delete
                    </Button>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap gap-2">
                  {item.platforms.map((platform) => (
                    <span
                      className="rounded-full border border-stone-200 bg-stone-50 px-2.5 py-1 text-xs font-semibold text-stone-600"
                      key={platform}
                    >
                      {platformName(platform)}
                    </span>
                  ))}
                  {item.tags.map((tag) => (
                    <span
                      className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800"
                      key={tag}
                    >
                      #{tag}
                    </span>
                  ))}
                </div>

                <div className="mt-4">
                  {item.results.length === 0 ? (
                    <p className="text-sm text-stone-500">
                      Not checked yet. Choose Recheck to run the platforms now.
                    </p>
                  ) : (
                    <ul className="grid gap-2 sm:grid-cols-2">
                      {item.results.map((result) => (
                        <li
                          className="rounded-xl border border-stone-200/80 px-3 py-2.5"
                          key={result.platform}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-semibold text-stone-800">
                              {platformName(result.platform)}
                            </span>
                            <span
                              className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${resultStyles[result.status]}`}
                            >
                              {resultLabels[result.status]}
                            </span>
                          </div>
                          <p className="mt-1 text-xs leading-5 text-stone-600">
                            {result.message}
                          </p>
                          {result.profileUrl ? (
                            <a
                              className="mt-1 inline-flex text-xs font-semibold text-amber-800 underline-offset-4 hover:underline"
                              href={result.profileUrl}
                              rel="noopener noreferrer"
                              target="_blank"
                            >
                              View profile
                            </a>
                          ) : null}
                        </li>
                      ))}
                    </ul>
                  )}
                  {item.lastCheckedAt ? (
                    <p className="mt-2 text-xs text-stone-500">
                      Last checked {formatDateTime(item.lastCheckedAt)}
                    </p>
                  ) : null}
                </div>

                {editing ? (
                  <form
                    className="mt-4 grid gap-3 rounded-xl border border-stone-200 bg-stone-50/70 p-4 sm:grid-cols-[1fr_1.5fr_auto]"
                    onSubmit={(event) => void saveEdit(event, item)}
                  >
                    <label className="text-xs font-semibold text-stone-700">
                      Collection
                      <input
                        className="mt-1 h-10 w-full rounded-lg border border-stone-300 bg-white px-3 text-sm text-stone-900 outline-none focus:border-amber-600 focus:ring-2 focus:ring-amber-600/20"
                        maxLength={60}
                        onChange={(event) => setCollectionDraft(event.target.value)}
                        placeholder="Ideas"
                        value={collectionDraft}
                      />
                    </label>
                    <label className="text-xs font-semibold text-stone-700">
                      Tags (comma separated)
                      <input
                        className="mt-1 h-10 w-full rounded-lg border border-stone-300 bg-white px-3 text-sm text-stone-900 outline-none focus:border-amber-600 focus:ring-2 focus:ring-amber-600/20"
                        onChange={(event) => setTagsDraft(event.target.value)}
                        placeholder="launch, personal"
                        value={tagsDraft}
                      />
                    </label>
                    <div className="flex items-end gap-2">
                      <Button disabled={busy} size="sm" type="submit" variant="solid">
                        Save
                      </Button>
                      <Button
                        iconRight={null}
                        onClick={() => setEditingId(null)}
                        size="sm"
                        type="button"
                        variant="ghost"
                      >
                        <X aria-hidden="true" className="size-4" />
                        Cancel
                      </Button>
                    </div>
                  </form>
                ) : null}
              </li>
            );
          })}
        </ul>
      ) : null}

      {nextCursor ? (
        <div className="mt-6 flex justify-center">
          <Button
            disabled={loading}
            iconRight={null}
            onClick={() => void loadMore()}
            variant="outline"
          >
            {loading ? (
              <Loader2 aria-hidden="true" className="size-4 animate-spin" />
            ) : null}
            Load more
          </Button>
        </div>
      ) : null}
    </main>
  );
}

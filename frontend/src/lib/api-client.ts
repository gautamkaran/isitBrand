import type { PlatformId } from "./platforms";

export type CheckStatus =
  | "taken"
  | "likely_available"
  | "unknown"
  | "invalid_format";

export interface PlatformCheckResult {
  platform: PlatformId;
  status: CheckStatus;
  checkedAt: string | null;
  profileUrl: string;
  message: string;
}

export interface CheckResponse {
  username: string;
  results: PlatformCheckResult[];
}

export interface CheckRequest {
  username: string;
  platforms: PlatformId[];
}

export interface AuthUser {
  id: string;
  email: string;
  createdAt: string;
}

export interface SavedItem {
  id: string;
  username: string;
  platforms: PlatformId[];
  collection: string | null;
  tags: string[];
  results: PlatformCheckResult[];
  lastCheckedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface SavedPage {
  items: SavedItem[];
  nextCursor: string | null;
}

export interface SavedExport {
  exportedAt: string;
  items: SavedItem[];
}

export class ApiClientError extends Error {
  readonly status: number;
  readonly code: string | null;

  constructor(message: string, status: number, code: string | null) {
    super(message);
    this.name = "ApiClientError";
    this.status = status;
    this.code = code;
  }
}

const API_BASE_URL = (process.env.NEXT_PUBLIC_API_BASE_URL ?? "").replace(
  /\/+$/,
  "",
);

interface RequestOptions {
  method?: "GET" | "POST" | "PATCH" | "DELETE";
  body?: unknown;
  signal?: AbortSignal;
}

async function apiRequest<T>(
  path: string,
  options: RequestOptions = {},
): Promise<T> {
  let response: Response;

  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method: options.method ?? "GET",
      headers:
        options.body === undefined
          ? undefined
          : { "Content-Type": "application/json" },
      body:
        options.body === undefined ? undefined : JSON.stringify(options.body),
      credentials: "include",
      signal: options.signal,
    });
  } catch (caught) {
    // Keep aborts intact so callers can ignore stale requests.
    if (caught instanceof DOMException && caught.name === "AbortError") {
      throw caught;
    }
    throw new ApiClientError(
      "The service is unavailable right now. Please try again in a moment.",
      0,
      "NETWORK_ERROR",
    );
  }

  if (response.status === 204) {
    return undefined as T;
  }

  const payload = (await response.json().catch(() => null)) as
    | (T & { error?: { code?: string; message?: string } })
    | null;

  if (!response.ok) {
    throw new ApiClientError(
      payload?.error?.message ??
        (payload === null
          ? "The service did not respond correctly. Please try again in a moment."
          : "The request could not be completed. Please try again."),
      response.status,
      payload?.error?.code ?? null,
    );
  }

  if (payload === null) {
    throw new ApiClientError(
      "The server returned an unexpected response.",
      response.status,
      null,
    );
  }

  return payload as T;
}

/**
 * Relative URLs go through the Next.js rewrite (same-origin);
 * NEXT_PUBLIC_API_BASE_URL supports separate deployments.
 */
export function checkUsername(
  input: CheckRequest,
  signal: AbortSignal,
): Promise<CheckResponse> {
  return apiRequest<CheckResponse>("/api/v1/check", {
    method: "POST",
    body: input,
    signal,
  });
}

export function registerAccount(
  email: string,
  password: string,
): Promise<{ user: AuthUser }> {
  return apiRequest<{ user: AuthUser }>("/api/v1/auth/register", {
    method: "POST",
    body: { email, password },
  });
}

export function loginAccount(
  email: string,
  password: string,
): Promise<{ user: AuthUser }> {
  return apiRequest<{ user: AuthUser }>("/api/v1/auth/login", {
    method: "POST",
    body: { email, password },
  });
}

export function logoutAccount(): Promise<void> {
  return apiRequest<void>("/api/v1/auth/logout", { method: "POST", body: {} });
}

export function getMe(): Promise<{ user: AuthUser }> {
  return apiRequest<{ user: AuthUser }>("/api/v1/auth/me");
}

export function createSavedItem(input: {
  username: string;
  platforms: PlatformId[];
  collection?: string | null;
  tags?: string[];
}): Promise<{ item: SavedItem }> {
  return apiRequest<{ item: SavedItem }>("/api/v1/saved", {
    method: "POST",
    body: input,
  });
}

export function listSavedItems(
  cursor: string | null,
  collection?: string | null,
): Promise<SavedPage> {
  const params = new URLSearchParams();
  if (cursor) {
    params.set("cursor", cursor);
  }
  if (collection) {
    params.set("collection", collection);
  }
  const query = params.toString();
  return apiRequest<SavedPage>(`/api/v1/saved${query ? `?${query}` : ""}`);
}

export function updateSavedItem(
  id: string,
  input: { collection: string | null; tags: string[] },
): Promise<{ item: SavedItem }> {
  return apiRequest<{ item: SavedItem }>(`/api/v1/saved/${id}`, {
    method: "PATCH",
    body: input,
  });
}

export function recheckSavedItem(id: string): Promise<{ item: SavedItem }> {
  return apiRequest<{ item: SavedItem }>(`/api/v1/saved/${id}/recheck`, {
    method: "POST",
    body: {},
  });
}

export function deleteSavedItem(id: string): Promise<void> {
  return apiRequest<void>(`/api/v1/saved/${id}`, { method: "DELETE" });
}

export function exportSavedItems(): Promise<SavedExport> {
  return apiRequest<SavedExport>("/api/v1/saved/export");
}

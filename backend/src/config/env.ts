import { randomUUID } from "node:crypto";

function readInt(
  name: string,
  fallback: number,
  min: number,
  max: number,
): number {
  const raw = process.env[name];
  if (raw === undefined || raw.trim() === "") {
    return fallback;
  }

  const value = Number.parseInt(raw, 10);
  if (!Number.isInteger(value) || value < min || value > max) {
    throw new Error(`${name} must be an integer between ${min} and ${max}.`);
  }
  return value;
}

function readOrigins(): string[] {
  const raw = process.env.FRONTEND_ORIGIN ?? "http://localhost:3000";
  return raw
    .split(",")
    .map((origin) => origin.trim())
    .filter((origin) => origin.length > 0);
}

export const env = {
  nodeEnv: process.env.NODE_ENV ?? "development",
  port: readInt("PORT", 4000, 1, 65535),
  frontendOrigins: readOrigins(),
  trustProxy: process.env.TRUST_PROXY === "true",
  requestBodyLimit: process.env.BODY_LIMIT ?? "8kb",
  check: {
    timeoutMs: readInt("CHECK_TIMEOUT_MS", 5000, 500, 30_000),
    cacheTtlMs: readInt("CHECK_CACHE_TTL_MS", 120_000, 0, 3_600_000),
    cacheMaxEntries: readInt("CHECK_CACHE_MAX_ENTRIES", 1000, 1, 100_000),
    rateLimitWindowMs: readInt(
      "CHECK_RATE_LIMIT_WINDOW_MS",
      60_000,
      1_000,
      3_600_000,
    ),
    rateLimitMax: readInt("CHECK_RATE_LIMIT_MAX", 30, 1, 10_000),
  },
  saved: {
    recheckWindowMs: readInt(
      "SAVED_RECHECK_RATE_LIMIT_WINDOW_MS",
      60_000,
      1_000,
      3_600_000,
    ),
    recheckMax: readInt("SAVED_RECHECK_RATE_LIMIT_MAX", 20, 1, 10_000),
  },
  /**
   * Optional GitHub token used only by the backend adapter. Never expose this
   * value to the browser. Keep it in local env/secret storage.
   */
  githubToken: process.env.GITHUB_TOKEN?.trim() || null,
  requestIdHeader: "x-request-id",
  mongoUri:
    process.env.MONGODB_URI ?? "mongodb://localhost:27017/isitbrand",
  session: {
    cookieName: process.env.SESSION_COOKIE_NAME ?? "isitbrand_session",
    ttlSeconds: readInt(
      "SESSION_TTL_SECONDS",
      60 * 60 * 24 * 30,
      300,
      60 * 60 * 24 * 365,
    ),
    cookieSecure:
      process.env.COOKIE_SECURE === "true" ||
      process.env.NODE_ENV === "production",
  },
} as const;

export function newRequestId(): string {
  return randomUUID();
}

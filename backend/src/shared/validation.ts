import { badRequest } from "./errors.js";
import {
  isPlatformId,
  type CheckInput,
  type PlatformId,
} from "./types.js";

/** Common boundary rules from LOW_LEVEL_DESIGN.md section 3.2. */
const COMMON_USERNAME_PATTERN = /^[\p{L}\p{N}._-]{1,39}$/u;
const MAX_PLATFORMS = 4;

export function normalizeUsername(input: string): string {
  const trimmed = input.trim();
  return trimmed.startsWith("@") ? trimmed.slice(1) : trimmed;
}

export function isValidCommonUsername(username: string): boolean {
  return COMMON_USERNAME_PATTERN.test(username);
}

export function assertValidUsername(raw: unknown): string {
  if (typeof raw !== "string") {
    throw badRequest("INVALID_USERNAME", "Username must be a string.");
  }

  const username = normalizeUsername(raw);
  if (username.length === 0) {
    throw badRequest("INVALID_USERNAME", "Enter a username to check.");
  }
  if (!isValidCommonUsername(username)) {
    throw badRequest(
      "INVALID_USERNAME",
      "Enter 1–39 letters, numbers, periods, underscores, or hyphens.",
    );
  }
  return username;
}

export function assertValidPlatforms(raw: unknown): PlatformId[] {
  if (!Array.isArray(raw) || raw.length === 0) {
    throw badRequest("INVALID_PLATFORMS", "Select at least one platform.");
  }

  const unique: PlatformId[] = [];
  for (const value of raw) {
    if (!isPlatformId(value)) {
      throw badRequest(
        "INVALID_PLATFORMS",
        "One or more selected platforms are not supported.",
      );
    }
    if (!unique.includes(value)) {
      unique.push(value);
    }
  }

  if (unique.length > MAX_PLATFORMS) {
    throw badRequest(
      "INVALID_PLATFORMS",
      `Select at most ${MAX_PLATFORMS} platforms.`,
    );
  }

  return unique;
}

export function parseCheckBody(body: unknown): CheckInput {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    throw badRequest("INVALID_REQUEST", "Request body must be a JSON object.");
  }

  const record = body as Record<string, unknown>;
  const allowedKeys = new Set(["username", "platforms"]);
  for (const key of Object.keys(record)) {
    if (!allowedKeys.has(key)) {
      throw badRequest(
        "INVALID_REQUEST",
        `Unexpected field: ${key}.`,
      );
    }
  }

  return {
    username: assertValidUsername(record.username),
    platforms: assertValidPlatforms(record.platforms),
  };
}

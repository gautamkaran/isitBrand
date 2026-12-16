import { badRequest } from "../../shared/errors.js";
import {
  assertValidPlatforms,
  assertValidUsername,
} from "../../shared/validation.js";
import type { PlatformId } from "../../shared/types.js";

const MAX_COLLECTION_LENGTH = 60;
const MAX_TAGS = 10;
const MAX_TAG_LENGTH = 30;
const MAX_LIMIT = 50;
const DEFAULT_LIMIT = 20;
const TAG_PATTERN = /^[\p{L}\p{N} _-]+$/u;

export interface CreateSavedBody {
  username: string;
  platforms: PlatformId[];
  collection: string | null;
  tags: string[];
}

export interface UpdateSavedBody {
  collection: string | null;
  tags: string[];
}

export interface ListSavedQuery {
  cursor: string | null;
  limit: number;
  collection: string | null;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function assertKnownKeys(
  record: Record<string, unknown>,
  allowed: readonly string[],
): void {
  for (const key of Object.keys(record)) {
    if (!allowed.includes(key)) {
      throw badRequest("INVALID_REQUEST", `Unexpected field: ${key}.`);
    }
  }
}

export function parseCollection(raw: unknown): string | null {
  if (raw === undefined || raw === null || raw === "") {
    return null;
  }
  if (typeof raw !== "string") {
    throw badRequest("INVALID_COLLECTION", "Collection must be a string.");
  }

  const value = raw.trim();
  if (value.length === 0) {
    return null;
  }
  if (value.length > MAX_COLLECTION_LENGTH) {
    throw badRequest(
      "INVALID_COLLECTION",
      `Collection names are limited to ${MAX_COLLECTION_LENGTH} characters.`,
    );
  }
  return value;
}

export function parseTags(raw: unknown): string[] {
  if (raw === undefined || raw === null) {
    return [];
  }
  if (!Array.isArray(raw)) {
    throw badRequest("INVALID_TAGS", "Tags must be an array of strings.");
  }
  if (raw.length > MAX_TAGS) {
    throw badRequest(
      "INVALID_TAGS",
      `Add at most ${MAX_TAGS} tags.`,
    );
  }

  const tags: string[] = [];
  for (const value of raw) {
    if (typeof value !== "string") {
      throw badRequest("INVALID_TAGS", "Tags must be strings.");
    }
    const tag = value.trim();
    if (tag.length === 0) {
      continue;
    }
    if (tag.length > MAX_TAG_LENGTH || !TAG_PATTERN.test(tag)) {
      throw badRequest(
        "INVALID_TAGS",
        `Tags are 1–${MAX_TAG_LENGTH} letters, numbers, spaces, underscores, or hyphens.`,
      );
    }
    if (!tags.includes(tag)) {
      tags.push(tag);
    }
  }

  return tags;
}

export function parseCreateSavedBody(body: unknown): CreateSavedBody {
  if (!isPlainObject(body)) {
    throw badRequest("INVALID_REQUEST", "Request body must be a JSON object.");
  }
  assertKnownKeys(body, ["username", "platforms", "collection", "tags"]);

  return {
    username: assertValidUsername(body.username),
    platforms: assertValidPlatforms(body.platforms),
    collection: parseCollection(body.collection),
    tags: parseTags(body.tags),
  };
}

export function parseUpdateSavedBody(body: unknown): UpdateSavedBody {
  if (!isPlainObject(body)) {
    throw badRequest("INVALID_REQUEST", "Request body must be a JSON object.");
  }
  assertKnownKeys(body, ["collection", "tags"]);

  if (
    !Object.hasOwn(body, "collection") &&
    !Object.hasOwn(body, "tags")
  ) {
    throw badRequest(
      "INVALID_REQUEST",
      "Provide a collection or tags to update.",
    );
  }

  return {
    collection: parseCollection(body.collection),
    tags: parseTags(body.tags),
  };
}

export function parseListSavedQuery(query: unknown): ListSavedQuery {
  const record = isPlainObject(query) ? query : {};
  assertKnownKeys(record, ["cursor", "limit", "collection"]);

  let cursor: string | null = null;
  if (record.cursor !== undefined) {
    if (typeof record.cursor !== "string" || record.cursor.length === 0) {
      throw badRequest("INVALID_CURSOR", "Cursor is invalid.");
    }
    cursor = record.cursor;
  }

  let limit = DEFAULT_LIMIT;
  if (record.limit !== undefined) {
    if (typeof record.limit !== "string" || !/^\d{1,3}$/.test(record.limit)) {
      throw badRequest("INVALID_LIMIT", "Limit is invalid.");
    }
    limit = Math.min(MAX_LIMIT, Math.max(1, Number.parseInt(record.limit, 10)));
  }

  return {
    cursor,
    limit,
    collection: parseCollection(record.collection),
  };
}

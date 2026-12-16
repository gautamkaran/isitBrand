import type { PlatformCheckResult, PlatformId } from "../../shared/types.js";

export interface SavedUsername {
  id: string;
  userId: string;
  username: string;
  usernameNormalized: string;
  platforms: PlatformId[];
  collection: string | null;
  tags: string[];
  results: PlatformCheckResult[];
  lastCheckedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface SavedUsernameList {
  items: SavedUsername[];
  nextCursor: string | null;
}

export interface SavedUsernameResponse {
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

export function toSavedUsernameResponse(
  item: SavedUsername,
): SavedUsernameResponse {
  return {
    id: item.id,
    username: item.username,
    platforms: item.platforms,
    collection: item.collection,
    tags: item.tags,
    results: item.results,
    lastCheckedAt: item.lastCheckedAt
      ? item.lastCheckedAt.toISOString()
      : null,
    createdAt: item.createdAt.toISOString(),
    updatedAt: item.updatedAt.toISOString(),
  };
}

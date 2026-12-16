import type { PlatformCheckResult, PlatformId } from "../../shared/types.js";
import type {
  SavedUsername,
  SavedUsernameList,
} from "./saved.model.js";

export interface CreateSavedInput {
  userId: string;
  username: string;
  usernameNormalized: string;
  platforms: PlatformId[];
  collection: string | null;
  tags: string[];
  results: PlatformCheckResult[];
  lastCheckedAt: Date | null;
}

export interface ListSavedOptions {
  cursor: string | null;
  limit: number;
  collection: string | null;
}

export interface SavedUsernameRepository {
  create(input: CreateSavedInput): Promise<SavedUsername>;
  findById(userId: string, id: string): Promise<SavedUsername | null>;
  list(userId: string, options: ListSavedOptions): Promise<SavedUsernameList>;
  listAll(userId: string): Promise<SavedUsername[]>;
  update(
    userId: string,
    id: string,
    input: { collection: string | null; tags: string[] },
  ): Promise<SavedUsername | null>;
  updateResults(
    userId: string,
    id: string,
    results: PlatformCheckResult[],
    lastCheckedAt: Date,
  ): Promise<SavedUsername | null>;
  delete(userId: string, id: string): Promise<boolean>;
}

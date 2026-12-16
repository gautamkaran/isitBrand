import { ApiError } from "../../src/shared/errors.js";
import {
  decodeCursor,
  encodeCursor,
} from "../../src/modules/saved/cursor.js";
import type {
  CreateSavedInput,
  ListSavedOptions,
  SavedUsernameRepository,
} from "../../src/modules/saved/saved.repository.js";
import type {
  SavedUsername,
  SavedUsernameList,
} from "../../src/modules/saved/saved.model.js";

export class InMemorySavedRepository implements SavedUsernameRepository {
  readonly items = new Map<string, SavedUsername>();
  private counter = 0;

  async create(input: CreateSavedInput): Promise<SavedUsername> {
    for (const item of this.items.values()) {
      if (
        item.userId === input.userId &&
        item.usernameNormalized === input.usernameNormalized
      ) {
        throw new ApiError(
          409,
          "SAVED_USERNAME_EXISTS",
          "This username is already saved.",
        );
      }
    }

    this.counter += 1;
    const now = new Date();
    const item: SavedUsername = {
      id: `saved-${this.counter}`,
      userId: input.userId,
      username: input.username,
      usernameNormalized: input.usernameNormalized,
      platforms: input.platforms,
      collection: input.collection,
      tags: input.tags,
      results: input.results,
      lastCheckedAt: input.lastCheckedAt,
      createdAt: now,
      updatedAt: now,
    };
    this.items.set(item.id, item);
    return item;
  }

  async findById(userId: string, id: string): Promise<SavedUsername | null> {
    const item = this.items.get(id);
    return item && item.userId === userId ? item : null;
  }

  async list(
    userId: string,
    options: ListSavedOptions,
  ): Promise<SavedUsernameList> {
    let items = this.sorted(userId).filter(
      (item) =>
        options.collection === null || item.collection === options.collection,
    );

    if (options.cursor) {
      const decoded = decodeCursor(options.cursor);
      if (!decoded) {
        throw new ApiError(400, "INVALID_CURSOR", "Cursor is invalid.");
      }
      items = items.filter(
        (item) =>
          item.updatedAt.getTime() < decoded.updatedAt.getTime() ||
          (item.updatedAt.getTime() === decoded.updatedAt.getTime() &&
            item.id < decoded.id),
      );
    }

    const page = items.slice(0, options.limit);
    const hasMore = items.length > options.limit;
    const last = page.at(-1);

    return {
      items: page,
      nextCursor:
        hasMore && last ? encodeCursor(last.updatedAt, last.id) : null,
    };
  }

  async listAll(userId: string): Promise<SavedUsername[]> {
    return this.sorted(userId);
  }

  async update(
    userId: string,
    id: string,
    input: { collection: string | null; tags: string[] },
  ): Promise<SavedUsername | null> {
    const item = await this.findById(userId, id);
    if (!item) {
      return null;
    }

    const updated = {
      ...item,
      collection: input.collection,
      tags: input.tags,
      updatedAt: new Date(),
    };
    this.items.set(id, updated);
    return updated;
  }

  async updateResults(
    userId: string,
    id: string,
    results: SavedUsername["results"],
    lastCheckedAt: Date,
  ): Promise<SavedUsername | null> {
    const item = await this.findById(userId, id);
    if (!item) {
      return null;
    }

    const updated = {
      ...item,
      results,
      lastCheckedAt,
      updatedAt: new Date(),
    };
    this.items.set(id, updated);
    return updated;
  }

  async delete(userId: string, id: string): Promise<boolean> {
    const item = await this.findById(userId, id);
    if (!item) {
      return false;
    }
    this.items.delete(id);
    return true;
  }

  private sorted(userId: string): SavedUsername[] {
    return [...this.items.values()]
      .filter((item) => item.userId === userId)
      .sort((a, b) => {
        const byDate = b.updatedAt.getTime() - a.updatedAt.getTime();
        return byDate !== 0 ? byDate : b.id.localeCompare(a.id);
      });
  }
}

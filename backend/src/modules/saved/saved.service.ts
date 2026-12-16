import { ApiError } from "../../shared/errors.js";
import type { UsernameCheckService } from "../checks/check.service.js";
import type {
  SavedUsernameRepository,
} from "./saved.repository.js";
import {
  toSavedUsernameResponse,
  type SavedUsernameResponse,
} from "./saved.model.js";
import type {
  CreateSavedBody,
  ListSavedQuery,
  UpdateSavedBody,
} from "./validation.js";

export interface SavedUsernameListResponse {
  items: SavedUsernameResponse[];
  nextCursor: string | null;
}

export class SavedUsernameService {
  constructor(
    private readonly repository: SavedUsernameRepository,
    private readonly checks: UsernameCheckService,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async create(
    userId: string,
    input: CreateSavedBody,
  ): Promise<SavedUsernameResponse> {
    const item = await this.repository.create({
      userId,
      username: input.username,
      usernameNormalized: input.username.toLowerCase(),
      platforms: input.platforms,
      collection: input.collection,
      tags: input.tags,
      results: [],
      lastCheckedAt: null,
    });

    return toSavedUsernameResponse(item);
  }

  async list(
    userId: string,
    query: ListSavedQuery,
  ): Promise<SavedUsernameListResponse> {
    const page = await this.repository.list(userId, {
      cursor: query.cursor,
      limit: query.limit,
      collection: query.collection,
    });

    return {
      items: page.items.map(toSavedUsernameResponse),
      nextCursor: page.nextCursor,
    };
  }

  async update(
    userId: string,
    id: string,
    input: UpdateSavedBody,
  ): Promise<SavedUsernameResponse> {
    const item = await this.repository.update(userId, id, {
      collection: input.collection,
      tags: input.tags,
    });

    if (!item) {
      throw this.notFound();
    }
    return toSavedUsernameResponse(item);
  }

  async recheck(
    userId: string,
    id: string,
  ): Promise<SavedUsernameResponse> {
    const item = await this.repository.findById(userId, id);
    if (!item) {
      throw this.notFound();
    }

    const response = await this.checks.check(item.username, item.platforms);
    const updated = await this.repository.updateResults(
      userId,
      id,
      response.results,
      this.now(),
    );

    if (!updated) {
      throw this.notFound();
    }
    return toSavedUsernameResponse(updated);
  }

  async delete(userId: string, id: string): Promise<void> {
    const deleted = await this.repository.delete(userId, id);
    if (!deleted) {
      throw this.notFound();
    }
  }

  async export(userId: string): Promise<SavedUsernameResponse[]> {
    const items = await this.repository.listAll(userId);
    return items.map(toSavedUsernameResponse);
  }

  private notFound(): ApiError {
    // 404 for both missing and other-user items so ownership is not leaked.
    return new ApiError(404, "SAVED_NOT_FOUND", "Saved username not found.");
  }
}

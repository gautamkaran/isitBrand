import {
  ObjectId,
  type Collection,
  type Db,
  type Filter,
  type WithId,
} from "mongodb";

import type { PlatformCheckResult } from "../shared/types.js";
import { ApiError, badRequest } from "../shared/errors.js";
import {
  decodeCursor,
  encodeCursor,
} from "../modules/saved/cursor.js";
import type {
  CreateSavedInput,
  ListSavedOptions,
  SavedUsernameRepository,
} from "../modules/saved/saved.repository.js";
import type {
  SavedUsername,
  SavedUsernameList,
} from "../modules/saved/saved.model.js";
import type { PlatformId } from "../shared/types.js";

interface SavedDocument {
  userId: ObjectId;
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

function isDuplicateKeyError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: unknown }).code === 11000
  );
}

function toSaved(document: WithId<SavedDocument>): SavedUsername {
  return {
    id: document._id.toHexString(),
    userId: document.userId.toHexString(),
    username: document.username,
    usernameNormalized: document.usernameNormalized,
    platforms: document.platforms,
    collection: document.collection,
    tags: document.tags,
    results: document.results,
    lastCheckedAt: document.lastCheckedAt,
    createdAt: document.createdAt,
    updatedAt: document.updatedAt,
  };
}

export class MongoSavedUsernameRepository implements SavedUsernameRepository {
  private readonly collection: Collection<SavedDocument>;

  constructor(db: Db) {
    this.collection = db.collection<SavedDocument>("saved_usernames");
  }

  async create(input: CreateSavedInput): Promise<SavedUsername> {
    const now = new Date();
    const document: SavedDocument = {
      userId: new ObjectId(input.userId),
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

    try {
      const result = await this.collection.insertOne(document);
      return toSaved({ ...document, _id: result.insertedId });
    } catch (error) {
      if (isDuplicateKeyError(error)) {
        throw new ApiError(
          409,
          "SAVED_USERNAME_EXISTS",
          "This username is already saved.",
        );
      }
      throw error;
    }
  }

  async findById(userId: string, id: string): Promise<SavedUsername | null> {
    if (!ObjectId.isValid(userId) || !ObjectId.isValid(id)) {
      return null;
    }
    const document = await this.collection.findOne({
      _id: new ObjectId(id),
      userId: new ObjectId(userId),
    });
    return document ? toSaved(document) : null;
  }

  async list(
    userId: string,
    options: ListSavedOptions,
  ): Promise<SavedUsernameList> {
    if (!ObjectId.isValid(userId)) {
      return { items: [], nextCursor: null };
    }

    const filter: Filter<SavedDocument> = {
      userId: new ObjectId(userId),
    };
    if (options.collection !== null) {
      filter.collection = options.collection;
    }

    if (options.cursor) {
      const decoded = decodeCursor(options.cursor);
      if (!decoded || !ObjectId.isValid(decoded.id)) {
        throw badRequest("INVALID_CURSOR", "Cursor is invalid.");
      }
      filter.$or = [
        { updatedAt: { $lt: decoded.updatedAt } },
        {
          updatedAt: decoded.updatedAt,
          _id: { $lt: new ObjectId(decoded.id) },
        },
      ];
    }

    const documents = await this.collection
      .find(filter)
      .sort({ updatedAt: -1, _id: -1 })
      .limit(options.limit + 1)
      .toArray();

    const hasMore = documents.length > options.limit;
    const page = hasMore ? documents.slice(0, options.limit) : documents;
    const last = page.at(-1);

    return {
      items: page.map(toSaved),
      nextCursor:
        hasMore && last ? encodeCursor(last.updatedAt, last._id.toHexString()) : null,
    };
  }

  async listAll(userId: string): Promise<SavedUsername[]> {
    if (!ObjectId.isValid(userId)) {
      return [];
    }

    const documents = await this.collection
      .find({ userId: new ObjectId(userId) })
      .sort({ updatedAt: -1, _id: -1 })
      .toArray();

    return documents.map(toSaved);
  }

  async update(
    userId: string,
    id: string,
    input: { collection: string | null; tags: string[] },
  ): Promise<SavedUsername | null> {
    if (!ObjectId.isValid(userId) || !ObjectId.isValid(id)) {
      return null;
    }

    const document = await this.collection.findOneAndUpdate(
      { _id: new ObjectId(id), userId: new ObjectId(userId) },
      {
        $set: {
          collection: input.collection,
          tags: input.tags,
          updatedAt: new Date(),
        },
      },
      { returnDocument: "after" },
    );

    return document ? toSaved(document) : null;
  }

  async updateResults(
    userId: string,
    id: string,
    results: PlatformCheckResult[],
    lastCheckedAt: Date,
  ): Promise<SavedUsername | null> {
    if (!ObjectId.isValid(userId) || !ObjectId.isValid(id)) {
      return null;
    }

    const document = await this.collection.findOneAndUpdate(
      { _id: new ObjectId(id), userId: new ObjectId(userId) },
      {
        $set: {
          results,
          lastCheckedAt,
          updatedAt: new Date(),
        },
      },
      { returnDocument: "after" },
    );

    return document ? toSaved(document) : null;
  }

  async delete(userId: string, id: string): Promise<boolean> {
    if (!ObjectId.isValid(userId) || !ObjectId.isValid(id)) {
      return false;
    }

    const result = await this.collection.deleteOne({
      _id: new ObjectId(id),
      userId: new ObjectId(userId),
    });
    return result.deletedCount > 0;
  }
}

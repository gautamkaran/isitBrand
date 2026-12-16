import { ObjectId, type Collection, type Db, type WithId } from "mongodb";

import type { Session, User } from "./records.js";
import { ApiError } from "../shared/errors.js";
import type {
  CreateSessionInput,
  CreateUserInput,
  SessionRepository,
  UserRepository,
} from "../modules/auth/repositories.js";

interface UserDocument {
  emailNormalized: string;
  passwordHash: string;
  emailVerifiedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

interface SessionDocument {
  userId: ObjectId;
  tokenHash: string;
  createdAt: Date;
  expiresAt: Date;
  lastSeenAt: Date;
}

function isDuplicateKeyError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: unknown }).code === 11000
  );
}

function toUser(document: WithId<UserDocument>): User {
  return {
    id: document._id.toHexString(),
    emailNormalized: document.emailNormalized,
    passwordHash: document.passwordHash,
    emailVerifiedAt: document.emailVerifiedAt,
    createdAt: document.createdAt,
    updatedAt: document.updatedAt,
  };
}

function toSession(document: WithId<SessionDocument>): Session {
  return {
    id: document._id.toHexString(),
    userId: document.userId.toHexString(),
    tokenHash: document.tokenHash,
    createdAt: document.createdAt,
    expiresAt: document.expiresAt,
    lastSeenAt: document.lastSeenAt,
  };
}

export class MongoUserRepository implements UserRepository {
  private readonly collection: Collection<UserDocument>;

  constructor(db: Db) {
    this.collection = db.collection<UserDocument>("users");
  }

  async create(input: CreateUserInput): Promise<User> {
    const now = new Date();
    const document: UserDocument = {
      emailNormalized: input.emailNormalized,
      passwordHash: input.passwordHash,
      emailVerifiedAt: null,
      createdAt: now,
      updatedAt: now,
    };

    try {
      const result = await this.collection.insertOne(document);
      return toUser({ ...document, _id: result.insertedId });
    } catch (error) {
      if (isDuplicateKeyError(error)) {
        throw new ApiError(
          409,
          "EMAIL_IN_USE",
          "An account with this email already exists.",
        );
      }
      throw error;
    }
  }

  async findByEmailNormalized(
    emailNormalized: string,
  ): Promise<User | null> {
    const document = await this.collection.findOne({ emailNormalized });
    return document ? toUser(document) : null;
  }

  async findById(id: string): Promise<User | null> {
    if (!ObjectId.isValid(id)) {
      return null;
    }
    const document = await this.collection.findOne({ _id: new ObjectId(id) });
    return document ? toUser(document) : null;
  }

  async deleteById(id: string): Promise<void> {
    if (!ObjectId.isValid(id)) {
      return;
    }
    await this.collection.deleteOne({ _id: new ObjectId(id) });
  }
}

export class MongoSessionRepository implements SessionRepository {
  private readonly collection: Collection<SessionDocument>;

  constructor(db: Db) {
    this.collection = db.collection<SessionDocument>("sessions");
  }

  async create(input: CreateSessionInput): Promise<Session> {
    const document: SessionDocument = {
      userId: new ObjectId(input.userId),
      tokenHash: input.tokenHash,
      createdAt: input.createdAt,
      expiresAt: input.expiresAt,
      lastSeenAt: input.lastSeenAt,
    };

    const result = await this.collection.insertOne(document);
    return toSession({ ...document, _id: result.insertedId });
  }

  async findByTokenHash(tokenHash: string): Promise<Session | null> {
    const document = await this.collection.findOne({ tokenHash });
    return document ? toSession(document) : null;
  }

  async deleteByTokenHash(tokenHash: string): Promise<void> {
    await this.collection.deleteOne({ tokenHash });
  }

  async deleteByUserId(userId: string): Promise<void> {
    if (!ObjectId.isValid(userId)) {
      return;
    }
    await this.collection.deleteMany({ userId: new ObjectId(userId) });
  }

  async touchLastSeen(id: string, lastSeenAt: Date): Promise<void> {
    if (!ObjectId.isValid(id)) {
      return;
    }
    await this.collection.updateOne(
      { _id: new ObjectId(id) },
      { $set: { lastSeenAt } },
    );
  }
}

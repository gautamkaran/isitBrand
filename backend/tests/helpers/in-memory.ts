import type {
  Session,
  User,
} from "../../src/database/records.js";
import { ApiError } from "../../src/shared/errors.js";
import type {
  CreateSessionInput,
  CreateUserInput,
  SessionRepository,
  UserRepository,
} from "../../src/modules/auth/repositories.js";

export class InMemoryUserRepository implements UserRepository {
  readonly users = new Map<string, User>();
  private counter = 0;

  async create(input: CreateUserInput): Promise<User> {
    if (
      [...this.users.values()].some(
        (user) => user.emailNormalized === input.emailNormalized,
      )
    ) {
      throw new ApiError(
        409,
        "EMAIL_IN_USE",
        "An account with this email already exists.",
      );
    }

    this.counter += 1;
    const now = new Date();
    const user: User = {
      id: `user-${this.counter}`,
      emailNormalized: input.emailNormalized,
      passwordHash: input.passwordHash,
      emailVerifiedAt: null,
      createdAt: now,
      updatedAt: now,
    };
    this.users.set(user.id, user);
    return user;
  }

  async findByEmailNormalized(
    emailNormalized: string,
  ): Promise<User | null> {
    for (const user of this.users.values()) {
      if (user.emailNormalized === emailNormalized) {
        return user;
      }
    }
    return null;
  }

  async findById(id: string): Promise<User | null> {
    return this.users.get(id) ?? null;
  }

  async deleteById(id: string): Promise<void> {
    this.users.delete(id);
  }
}

export class InMemorySessionRepository implements SessionRepository {
  readonly sessions = new Map<string, Session>();
  private counter = 0;

  async create(input: CreateSessionInput): Promise<Session> {
    this.counter += 1;
    const session: Session = { id: `session-${this.counter}`, ...input };
    this.sessions.set(session.id, session);
    return session;
  }

  async findByTokenHash(tokenHash: string): Promise<Session | null> {
    for (const session of this.sessions.values()) {
      if (session.tokenHash === tokenHash) {
        return session;
      }
    }
    return null;
  }

  async deleteByTokenHash(tokenHash: string): Promise<void> {
    for (const [id, session] of this.sessions) {
      if (session.tokenHash === tokenHash) {
        this.sessions.delete(id);
      }
    }
  }

  async deleteByUserId(userId: string): Promise<void> {
    for (const [id, session] of this.sessions) {
      if (session.userId === userId) {
        this.sessions.delete(id);
      }
    }
  }

  async touchLastSeen(id: string, lastSeenAt: Date): Promise<void> {
    const session = this.sessions.get(id);
    if (session) {
      this.sessions.set(id, { ...session, lastSeenAt });
    }
  }
}

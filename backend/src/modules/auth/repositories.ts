import type { User, Session } from "../../database/records.js";

export interface CreateUserInput {
  emailNormalized: string;
  passwordHash: string;
}

export interface CreateSessionInput {
  userId: string;
  tokenHash: string;
  createdAt: Date;
  expiresAt: Date;
  lastSeenAt: Date;
}

export interface UserRepository {
  create(input: CreateUserInput): Promise<User>;
  findByEmailNormalized(emailNormalized: string): Promise<User | null>;
  findById(id: string): Promise<User | null>;
  deleteById(id: string): Promise<void>;
}

export interface SessionRepository {
  create(input: CreateSessionInput): Promise<Session>;
  findByTokenHash(tokenHash: string): Promise<Session | null>;
  deleteByTokenHash(tokenHash: string): Promise<void>;
  deleteByUserId(userId: string): Promise<void>;
  touchLastSeen(id: string, lastSeenAt: Date): Promise<void>;
}

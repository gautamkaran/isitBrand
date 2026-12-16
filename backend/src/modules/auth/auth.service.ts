import { createHash } from "node:crypto";

import type { Session, User } from "../../database/records.js";
import { toPublicUser, type PublicUser } from "../../database/records.js";
import { ApiError, badRequest } from "../../shared/errors.js";
import {
  createSessionToken,
  hashPassword,
  verifyPassword,
} from "./password.js";
import type { SessionRepository, UserRepository } from "./repositories.js";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_EMAIL_LENGTH = 254;
const MIN_PASSWORD_LENGTH = 8;
const MAX_PASSWORD_LENGTH = 128;
const TOUCH_INTERVAL_MS = 5 * 60 * 1000;

export interface Credentials {
  email: string;
  password: string;
}

export interface AuthResult {
  user: PublicUser;
  token: string;
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function parseCredentials(body: unknown): Credentials {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    throw badRequest("INVALID_REQUEST", "Request body must be a JSON object.");
  }

  const record = body as Record<string, unknown>;
  for (const key of Object.keys(record)) {
    if (key !== "email" && key !== "password") {
      throw badRequest("INVALID_REQUEST", `Unexpected field: ${key}.`);
    }
  }

  if (typeof record.email !== "string") {
    throw badRequest("INVALID_EMAIL", "Enter a valid email address.");
  }
  const email = normalizeEmail(record.email);
  if (email.length > MAX_EMAIL_LENGTH || !EMAIL_PATTERN.test(email)) {
    throw badRequest("INVALID_EMAIL", "Enter a valid email address.");
  }

  if (typeof record.password !== "string") {
    throw badRequest("INVALID_PASSWORD", "Enter a password.");
  }
  if (
    record.password.length < MIN_PASSWORD_LENGTH ||
    record.password.length > MAX_PASSWORD_LENGTH
  ) {
    throw badRequest(
      "INVALID_PASSWORD",
      `Passwords must be ${MIN_PASSWORD_LENGTH}–${MAX_PASSWORD_LENGTH} characters.`,
    );
  }

  return { email, password: record.password };
}

export function hashSessionToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export class AuthService {
  private readonly dummyHash: Promise<string>;

  constructor(
    private readonly users: UserRepository,
    private readonly sessions: SessionRepository,
    private readonly sessionTtlSeconds: number,
    private readonly now: () => Date = () => new Date(),
  ) {
    // Used to keep failed-login timing close to a real verification attempt.
    this.dummyHash = hashPassword("isitbrand-timing-equalizer");
  }

  async register(credentials: Credentials): Promise<AuthResult> {
    const passwordHash = await hashPassword(credentials.password);
    const user = await this.users.create({
      emailNormalized: credentials.email,
      passwordHash,
    });

    return this.startSession(user);
  }

  async login(credentials: Credentials): Promise<AuthResult> {
    const user = await this.users.findByEmailNormalized(credentials.email);
    if (!user) {
      await verifyPassword(credentials.password, await this.dummyHash);
      throw this.invalidCredentials();
    }

    const valid = await verifyPassword(credentials.password, user.passwordHash);
    if (!valid) {
      throw this.invalidCredentials();
    }

    return this.startSession(user);
  }

  async authenticate(token: string): Promise<{ user: User; session: Session } | null> {
    const tokenHash = hashSessionToken(token);
    const session = await this.sessions.findByTokenHash(tokenHash);
    if (!session) {
      return null;
    }

    const currentTime = this.now();
    if (session.expiresAt.getTime() <= currentTime.getTime()) {
      await this.sessions.deleteByTokenHash(tokenHash);
      return null;
    }

    const user = await this.users.findById(session.userId);
    if (!user) {
      await this.sessions.deleteByTokenHash(tokenHash);
      return null;
    }

    if (
      currentTime.getTime() - session.lastSeenAt.getTime() >
      TOUCH_INTERVAL_MS
    ) {
      await this.sessions.touchLastSeen(session.id, currentTime);
    }

    return { user, session };
  }

  async logout(token: string): Promise<void> {
    await this.sessions.deleteByTokenHash(hashSessionToken(token));
  }

  private async startSession(user: User): Promise<AuthResult> {
    const token = createSessionToken();
    const createdAt = this.now();
    const expiresAt = new Date(
      createdAt.getTime() + this.sessionTtlSeconds * 1000,
    );

    await this.sessions.create({
      userId: user.id,
      tokenHash: hashSessionToken(token),
      createdAt,
      expiresAt,
      lastSeenAt: createdAt,
    });

    return { user: toPublicUser(user), token };
  }

  private invalidCredentials(): ApiError {
    return new ApiError(
      401,
      "INVALID_CREDENTIALS",
      "Email or password is incorrect.",
    );
  }
}

import { createHash } from "node:crypto";

import request from "supertest";
import { describe, expect, it } from "vitest";

import { createApp } from "../src/app.js";
import { createRateLimiter } from "../src/middleware/rate-limit.js";
import { AuthService } from "../src/modules/auth/auth.service.js";
import { hashPassword, verifyPassword } from "../src/modules/auth/password.js";
import {
  InMemorySessionRepository,
  InMemoryUserRepository,
} from "./helpers/in-memory.js";

function setup() {
  const users = new InMemoryUserRepository();
  const sessions = new InMemorySessionRepository();
  const authService = new AuthService(users, sessions, 3600);
  const app = createApp({
    authService,
    checkRateLimiter: createRateLimiter({ windowMs: 60_000, max: 100 }),
  });

  return { app, users, sessions, authService };
}

function extractCookie(response: request.Response): string {
  const cookies = response.headers["set-cookie"];
  const raw = Array.isArray(cookies) ? cookies[0] : cookies;
  if (!raw) {
    throw new Error("Expected a session cookie.");
  }
  return raw.split(";")[0] ?? "";
}

describe("password hashing", () => {
  it("hashes with a unique salt and verifies only the right password", async () => {
    const first = await hashPassword("correct horse battery staple");
    const second = await hashPassword("correct horse battery staple");

    expect(first).not.toBe("correct horse battery staple");
    expect(first).not.toBe(second);
    expect(await verifyPassword("correct horse battery staple", first)).toBe(
      true,
    );
    expect(await verifyPassword("wrong password", first)).toBe(false);
  });
});

describe("POST /api/v1/auth/register", () => {
  it("creates a user and stores only the hashed session token", async () => {
    const { app, sessions } = setup();

    const response = await request(app)
      .post("/api/v1/auth/register")
      .send({ email: "Person@Example.com", password: "long-enough-password" });

    expect(response.status).toBe(201);
    expect(response.body.user.email).toBe("person@example.com");
    expect(response.body.user.passwordHash).toBeUndefined();

    const cookie = extractCookie(response);
    const token = cookie.slice(cookie.indexOf("=") + 1);
    const stored = [...sessions.sessions.values()][0];

    expect(stored).toBeTruthy();
    expect(stored?.tokenHash).not.toBe(token);
    expect(stored?.tokenHash).toBe(
      createHash("sha256").update(token).digest("hex"),
    );

    const setCookie = String(response.headers["set-cookie"] ?? "");
    expect(setCookie).toMatch(/HttpOnly/i);
    expect(setCookie).toMatch(/SameSite=Lax/i);
  });

  it("rejects duplicate emails", async () => {
    const { app } = setup();
    const payload = { email: "person@example.com", password: "long-enough-password" };

    await request(app).post("/api/v1/auth/register").send(payload);
    const response = await request(app)
      .post("/api/v1/auth/register")
      .send(payload);

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe("EMAIL_IN_USE");
  });

  it("rejects invalid email and short passwords", async () => {
    const { app } = setup();

    const badEmail = await request(app)
      .post("/api/v1/auth/register")
      .send({ email: "not-an-email", password: "long-enough-password" });
    expect(badEmail.status).toBe(400);
    expect(badEmail.body.error.code).toBe("INVALID_EMAIL");

    const badPassword = await request(app)
      .post("/api/v1/auth/register")
      .send({ email: "person@example.com", password: "short" });
    expect(badPassword.status).toBe(400);
    expect(badPassword.body.error.code).toBe("INVALID_PASSWORD");
  });

  it("rejects state-changing requests from another origin", async () => {
    const { app } = setup();

    const response = await request(app)
      .post("/api/v1/auth/register")
      .set("Origin", "https://evil.example")
      .send({ email: "person@example.com", password: "long-enough-password" });

    expect(response.status).toBe(403);
  });
});

describe("sessions", () => {
  it("returns the current user and logs out", async () => {
    const { app } = setup();

    const registered = await request(app)
      .post("/api/v1/auth/register")
      .send({ email: "person@example.com", password: "long-enough-password" });
    const cookie = extractCookie(registered);

    const me = await request(app).get("/api/v1/auth/me").set("Cookie", cookie);
    expect(me.status).toBe(200);
    expect(me.body.user.email).toBe("person@example.com");

    const loggedOut = await request(app)
      .post("/api/v1/auth/logout")
      .set("Cookie", cookie);
    expect(loggedOut.status).toBe(204);

    const afterLogout = await request(app)
      .get("/api/v1/auth/me")
      .set("Cookie", cookie);
    expect(afterLogout.status).toBe(401);
  });

  it("logs in with the right password and rejects the wrong one generically", async () => {
    const { app } = setup();
    await request(app)
      .post("/api/v1/auth/register")
      .send({ email: "person@example.com", password: "long-enough-password" });

    const success = await request(app)
      .post("/api/v1/auth/login")
      .send({ email: "person@example.com", password: "long-enough-password" });
    expect(success.status).toBe(200);

    const failure = await request(app)
      .post("/api/v1/auth/login")
      .send({ email: "person@example.com", password: "wrong-password" });
    expect(failure.status).toBe(401);
    expect(failure.body.error.code).toBe("INVALID_CREDENTIALS");
    expect(failure.body.error.message).toBe("Email or password is incorrect.");

    const missingUser = await request(app)
      .post("/api/v1/auth/login")
      .send({ email: "nobody@example.com", password: "long-enough-password" });
    expect(missingUser.status).toBe(401);
    expect(missingUser.body.error.message).toBe(
      "Email or password is incorrect.",
    );
  });

  it("expires sessions after their TTL", async () => {
    const users = new InMemoryUserRepository();
    const sessions = new InMemorySessionRepository();
    let now = new Date("2026-01-01T00:00:00.000Z");
    const authService = new AuthService(users, sessions, 60, () => now);

    const result = await authService.register({
      email: "person@example.com",
      password: "long-enough-password",
    });

    expect(await authService.authenticate(result.token)).not.toBeNull();

    now = new Date("2026-01-01T00:01:01.000Z");
    expect(await authService.authenticate(result.token)).toBeNull();
    expect(sessions.sessions.size).toBe(0);
  });
});

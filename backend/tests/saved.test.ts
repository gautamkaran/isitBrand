import request from "supertest";
import { describe, expect, it } from "vitest";

import { createApp } from "../src/app.js";
import { createRateLimiter } from "../src/middleware/rate-limit.js";
import { AuthService } from "../src/modules/auth/auth.service.js";
import { UsernameCheckService } from "../src/modules/checks/check.service.js";
import { ResultCache } from "../src/modules/checks/result-cache.js";
import { SavedUsernameService } from "../src/modules/saved/saved.service.js";
import type { PlatformAdapter } from "../src/platform-adapters/platform-adapter.js";
import type { PlatformId } from "../src/shared/types.js";
import {
  InMemorySessionRepository,
  InMemoryUserRepository,
} from "./helpers/in-memory.js";
import { InMemorySavedRepository } from "./helpers/in-memory-saved.js";

function fakeAdapter(id: PlatformId): PlatformAdapter {
  return {
    id,
    validateUsername: () => true,
    buildProfileUrl: (username) => `https://example.test/${id}/${username}`,
    check: async (username) => ({
      platform: id,
      status: "taken",
      checkedAt: new Date().toISOString(),
      profileUrl: `https://example.test/${id}/${username}`,
      message: "exists",
    }),
  };
}

function setup() {
  const users = new InMemoryUserRepository();
  const sessions = new InMemorySessionRepository();
  const authService = new AuthService(users, sessions, 3600);
  const savedRepository = new InMemorySavedRepository();
  const checkService = new UsernameCheckService({
    adapters: {
      youtube: fakeAdapter("youtube"),
      instagram: fakeAdapter("instagram"),
      x: fakeAdapter("x"),
      github: fakeAdapter("github"),
    },
    cache: new ResultCache(60_000, 100),
    timeoutMs: 1000,
  });
  const savedService = new SavedUsernameService(
    savedRepository,
    checkService,
  );
  const app = createApp({
    authService,
    savedService,
    checkService,
    checkRateLimiter: createRateLimiter({ windowMs: 60_000, max: 100 }),
    recheckRateLimiter: createRateLimiter({ windowMs: 60_000, max: 100 }),
  });

  return { app, savedRepository };
}

function extractCookie(response: request.Response): string {
  const cookies = response.headers["set-cookie"];
  const raw = Array.isArray(cookies) ? cookies[0] : cookies;
  if (!raw) {
    throw new Error("Expected a session cookie.");
  }
  return raw.split(";")[0] ?? "";
}

async function signUp(
  app: ReturnType<typeof createApp>,
  email: string,
): Promise<string> {
  const response = await request(app)
    .post("/api/v1/auth/register")
    .send({ email, password: "long-enough-password" });
  expect(response.status).toBe(201);
  return extractCookie(response);
}

describe("saved username authorization", () => {
  it("requires a session for every saved endpoint", async () => {
    const { app } = setup();

    expect((await request(app).get("/api/v1/saved")).status).toBe(401);
    expect(
      (
        await request(app)
          .post("/api/v1/saved")
          .send({ username: "brandname", platforms: ["github"] })
      ).status,
    ).toBe(401);
    expect((await request(app).get("/api/v1/saved/export")).status).toBe(401);
  });
});

describe("saved username CRUD", () => {
  it("creates, lists, updates, rechecks, exports, and deletes an item", async () => {
    const { app } = setup();
    const cookie = await signUp(app, "creator@example.com");

    const created = await request(app)
      .post("/api/v1/saved")
      .set("Cookie", cookie)
      .send({
        username: "BrandName",
        platforms: ["github", "youtube"],
        collection: "Ideas",
        tags: ["launch", "launch", "personal"],
      });

    expect(created.status).toBe(201);
    expect(created.body.item.username).toBe("BrandName");
    expect(created.body.item.collection).toBe("Ideas");
    expect(created.body.item.tags).toEqual(["launch", "personal"]);
    expect(created.body.item.results).toEqual([]);
    const id = created.body.item.id as string;

    const duplicate = await request(app)
      .post("/api/v1/saved")
      .set("Cookie", cookie)
      .send({ username: "brandname", platforms: ["github"] });
    expect(duplicate.status).toBe(409);
    expect(duplicate.body.error.code).toBe("SAVED_USERNAME_EXISTS");

    const listed = await request(app)
      .get("/api/v1/saved")
      .set("Cookie", cookie);
    expect(listed.status).toBe(200);
    expect(listed.body.items).toHaveLength(1);
    expect(listed.body.nextCursor).toBeNull();

    const updated = await request(app)
      .patch(`/api/v1/saved/${id}`)
      .set("Cookie", cookie)
      .send({ collection: "Final names", tags: ["favorite"] });
    expect(updated.status).toBe(200);
    expect(updated.body.item.collection).toBe("Final names");
    expect(updated.body.item.tags).toEqual(["favorite"]);

    const rechecked = await request(app)
      .post(`/api/v1/saved/${id}/recheck`)
      .set("Cookie", cookie);
    expect(rechecked.status).toBe(200);
    expect(rechecked.body.item.results).toHaveLength(2);
    expect(rechecked.body.item.results[0].status).toBe("taken");
    expect(rechecked.body.item.lastCheckedAt).toBeTruthy();

    const exported = await request(app)
      .get("/api/v1/saved/export")
      .set("Cookie", cookie);
    expect(exported.status).toBe(200);
    expect(exported.body.exportedAt).toBeTruthy();
    expect(exported.body.items).toHaveLength(1);

    const deleted = await request(app)
      .delete(`/api/v1/saved/${id}`)
      .set("Cookie", cookie);
    expect(deleted.status).toBe(204);

    const listedAfter = await request(app)
      .get("/api/v1/saved")
      .set("Cookie", cookie);
    expect(listedAfter.body.items).toHaveLength(0);

    const deleteAgain = await request(app)
      .delete(`/api/v1/saved/${id}`)
      .set("Cookie", cookie);
    expect(deleteAgain.status).toBe(404);
  });

  it("keeps one user's items invisible to another user", async () => {
    const { app } = setup();
    const cookieA = await signUp(app, "a@example.com");
    const cookieB = await signUp(app, "b@example.com");

    const created = await request(app)
      .post("/api/v1/saved")
      .set("Cookie", cookieA)
      .send({ username: "brandname", platforms: ["github"] });
    const id = created.body.item.id as string;

    const listB = await request(app)
      .get("/api/v1/saved")
      .set("Cookie", cookieB);
    expect(listB.body.items).toHaveLength(0);

    const patchB = await request(app)
      .patch(`/api/v1/saved/${id}`)
      .set("Cookie", cookieB)
      .send({ collection: "Stolen" });
    expect(patchB.status).toBe(404);

    const recheckB = await request(app)
      .post(`/api/v1/saved/${id}/recheck`)
      .set("Cookie", cookieB);
    expect(recheckB.status).toBe(404);

    const deleteB = await request(app)
      .delete(`/api/v1/saved/${id}`)
      .set("Cookie", cookieB);
    expect(deleteB.status).toBe(404);

    const exportB = await request(app)
      .get("/api/v1/saved/export")
      .set("Cookie", cookieB);
    expect(exportB.body.items).toHaveLength(0);
  });

  it("paginates with an opaque cursor", async () => {
    const { app } = setup();
    const cookie = await signUp(app, "pager@example.com");

    for (const username of ["one", "two", "three"]) {
      const response = await request(app)
        .post("/api/v1/saved")
        .set("Cookie", cookie)
        .send({ username, platforms: ["github"] });
      expect(response.status).toBe(201);
    }

    const first = await request(app)
      .get("/api/v1/saved?limit=2")
      .set("Cookie", cookie);
    expect(first.body.items).toHaveLength(2);
    expect(first.body.nextCursor).toBeTruthy();

    const second = await request(app)
      .get(`/api/v1/saved?limit=2&cursor=${first.body.nextCursor}`)
      .set("Cookie", cookie);
    expect(second.body.items).toHaveLength(1);
    expect(second.body.nextCursor).toBeNull();
  });

  it("validates saved input", async () => {
    const { app } = setup();
    const cookie = await signUp(app, "valid@example.com");

    const badPlatform = await request(app)
      .post("/api/v1/saved")
      .set("Cookie", cookie)
      .send({ username: "brandname", platforms: ["myspace"] });
    expect(badPlatform.status).toBe(400);

    const badTags = await request(app)
      .post("/api/v1/saved")
      .set("Cookie", cookie)
      .send({
        username: "brandname",
        platforms: ["github"],
        tags: ["bad/tag"],
      });
    expect(badTags.status).toBe(400);
    expect(badTags.body.error.code).toBe("INVALID_TAGS");

    const unknownField = await request(app)
      .post("/api/v1/saved")
      .set("Cookie", cookie)
      .send({
        username: "brandname",
        platforms: ["github"],
        status: "taken",
      });
    expect(unknownField.status).toBe(400);

    const emptyUpdate = await request(app)
      .patch("/api/v1/saved/saved-1")
      .set("Cookie", cookie)
      .send({});
    expect(emptyUpdate.status).toBe(400);

    const tooLong = await request(app)
      .post("/api/v1/saved")
      .set("Cookie", cookie)
      .send({
        username: "brandname",
        platforms: ["github"],
        collection: "x".repeat(61),
      });
    expect(tooLong.status).toBe(400);
    expect(tooLong.body.error.code).toBe("INVALID_COLLECTION");
  });
});

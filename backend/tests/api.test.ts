import request from "supertest";
import { describe, expect, it } from "vitest";

import { createApp } from "../src/app.js";
import { createRateLimiter } from "../src/middleware/rate-limit.js";
import { UsernameCheckService } from "../src/modules/checks/check.service.js";
import { ResultCache } from "../src/modules/checks/result-cache.js";
import type { PlatformAdapter } from "../src/platform-adapters/platform-adapter.js";
import type { PlatformId } from "../src/shared/types.js";

function stubService() {
  const adapter = (id: PlatformId): PlatformAdapter => ({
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
  });

  return new UsernameCheckService({
    adapters: {
      youtube: adapter("youtube"),
      instagram: adapter("instagram"),
      x: adapter("x"),
      github: adapter("github"),
    },
    cache: new ResultCache(60_000, 100),
    timeoutMs: 1000,
  });
}

function testApp(max = 100) {
  return createApp({
    checkService: stubService(),
    checkRateLimiter: createRateLimiter({ windowMs: 60_000, max }),
  });
}

describe("POST /api/v1/check", () => {
  it("returns a result per selected platform", async () => {
    const response = await request(testApp())
      .post("/api/v1/check")
      .send({ username: "@sample_name", platforms: ["youtube", "github"] });

    expect(response.status).toBe(200);
    expect(response.headers["x-request-id"]).toBeTruthy();
    expect(response.body.username).toBe("sample_name");
    expect(response.body.results.map((item: { platform: string }) => item.platform))
      .toEqual(["youtube", "github"]);
  });

  it("rejects invalid input with a stable error envelope", async () => {
    const response = await request(testApp())
      .post("/api/v1/check")
      .send({ username: "bad name", platforms: ["github"] });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("INVALID_USERNAME");
    expect(response.body.error.requestId).toBeTruthy();
  });

  it("rejects unknown platforms", async () => {
    const response = await request(testApp())
      .post("/api/v1/check")
      .send({ username: "sample", platforms: ["myspace"] });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("INVALID_PLATFORMS");
  });

  it("rejects oversized bodies", async () => {
    const response = await request(testApp())
      .post("/api/v1/check")
      .send({ username: "a".repeat(20_000), platforms: ["github"] });

    expect(response.status).toBe(413);
    expect(response.body.error.code).toBe("PAYLOAD_TOO_LARGE");
  });

  it("returns 429 with Retry-After when the limit is exceeded", async () => {
    const app = testApp(1);

    await request(app)
      .post("/api/v1/check")
      .send({ username: "sample", platforms: ["github"] });
    const response = await request(app)
      .post("/api/v1/check")
      .send({ username: "sample", platforms: ["github"] });

    expect(response.status).toBe(429);
    expect(response.headers["retry-after"]).toBeTruthy();
    expect(response.body.error.code).toBe("RATE_LIMITED");
  });
});

describe("health and unknown routes", () => {
  it("reports health", async () => {
    const response = await request(testApp()).get("/health");
    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: "ok" });
  });

  it("returns a JSON 404 envelope", async () => {
    const response = await request(testApp()).get("/api/v1/missing");
    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe("NOT_FOUND");
  });
});

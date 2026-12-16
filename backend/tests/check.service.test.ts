import { describe, expect, it, vi } from "vitest";

import { UsernameCheckService } from "../src/modules/checks/check.service.js";
import { ResultCache } from "../src/modules/checks/result-cache.js";
import type { PlatformAdapter } from "../src/platform-adapters/platform-adapter.js";
import type { PlatformId } from "../src/shared/types.js";

function fakeAdapter(
  id: PlatformId,
  check: PlatformAdapter["check"],
): PlatformAdapter {
  return {
    id,
    validateUsername: () => true,
    buildProfileUrl: (username) => `https://example.test/${id}/${username}`,
    check,
  };
}

function service(overrides: Partial<Record<PlatformId, PlatformAdapter>>) {
  const adapters = {
    youtube: fakeAdapter("youtube", async () => {
      throw new Error("unused");
    }),
    instagram: fakeAdapter("instagram", async () => {
      throw new Error("unused");
    }),
    x: fakeAdapter("x", async () => {
      throw new Error("unused");
    }),
    github: fakeAdapter("github", async () => {
      throw new Error("unused");
    }),
    ...overrides,
  } as Record<PlatformId, PlatformAdapter>;

  return new UsernameCheckService({
    adapters,
    cache: new ResultCache(120_000, 100),
    timeoutMs: 1000,
  });
}

describe("UsernameCheckService", () => {
  it("runs selected adapters and preserves per-platform results", async () => {
    const github = vi.fn<PlatformAdapter["check"]>(async (username) => ({
      platform: "github",
      status: "taken",
      checkedAt: new Date().toISOString(),
      profileUrl: `https://github.com/${username}`,
      message: "exists",
    }));
    const youtube = vi.fn<PlatformAdapter["check"]>(async (username) => ({
      platform: "youtube",
      status: "likely_available",
      checkedAt: new Date().toISOString(),
      profileUrl: `https://www.youtube.com/@${username}`,
      message: "missing",
    }));

    const response = await service({
      github: fakeAdapter("github", github),
      youtube: fakeAdapter("youtube", youtube),
    }).check("sample_name", ["github", "youtube"]);

    expect(response.username).toBe("sample_name");
    expect(response.results.map((item) => item.platform)).toEqual([
      "github",
      "youtube",
    ]);
    expect(response.results.map((item) => item.status)).toEqual([
      "taken",
      "likely_available",
    ]);
    expect(github).toHaveBeenCalledOnce();
    expect(youtube).toHaveBeenCalledOnce();
  });

  it("returns unknown for a failing adapter without hiding other results", async () => {
    const github = vi.fn<PlatformAdapter["check"]>(async () => {
      throw new Error("timeout");
    });
    const youtube = vi.fn<PlatformAdapter["check"]>(async (username) => ({
      platform: "youtube",
      status: "taken",
      checkedAt: new Date().toISOString(),
      profileUrl: `https://www.youtube.com/@${username}`,
      message: "exists",
    }));

    const response = await service({
      github: fakeAdapter("github", github),
      youtube: fakeAdapter("youtube", youtube),
    }).check("sample", ["github", "youtube"]);

    expect(response.results.find((item) => item.platform === "github")?.status)
      .toBe("unknown");
    expect(response.results.find((item) => item.platform === "youtube")?.status)
      .toBe("taken");
  });

  it("reuses cached taken results for the same normalized username", async () => {
    const check = vi.fn<PlatformAdapter["check"]>(async (username) => ({
      platform: "github",
      status: "taken" as const,
      checkedAt: new Date().toISOString(),
      profileUrl: `https://github.com/${username}`,
      message: "exists",
    }));

    const checker = service({ github: fakeAdapter("github", check) });
    await checker.check("Sample", ["github"]);
    await checker.check("sample", ["github"]);

    expect(check).toHaveBeenCalledOnce();
  });
});

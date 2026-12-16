import { describe, expect, it } from "vitest";

import { ResultCache } from "../src/modules/checks/result-cache.js";
import type { PlatformCheckResult } from "../src/shared/types.js";

function result(status: PlatformCheckResult["status"]): PlatformCheckResult {
  return {
    platform: "github",
    status,
    checkedAt: new Date().toISOString(),
    profileUrl: "https://github.com/sample",
    message: "test",
  };
}

describe("ResultCache", () => {
  it("only caches clear taken or available results", () => {
    const cache = new ResultCache(120_000, 10);
    cache.set("github", "sample", result("unknown"));
    cache.set("github", "sample", result("invalid_format"));
    expect(cache.get("github", "sample")).toBeNull();

    cache.set("github", "sample", result("taken"));
    expect(cache.get("github", "sample")?.status).toBe("taken");
  });

  it("expires entries after the TTL", () => {
    let now = 1_000;
    const cache = new ResultCache(500, 10, () => now);
    cache.set("github", "sample", result("likely_available"));

    now = 1_499;
    expect(cache.get("github", "sample")).not.toBeNull();
    now = 1_500;
    expect(cache.get("github", "sample")).toBeNull();
  });

  it("evicts the oldest entry when full", () => {
    const cache = new ResultCache(120_000, 2);
    cache.set("github", "one", result("taken"));
    cache.set("github", "two", result("taken"));
    cache.set("github", "three", result("taken"));

    expect(cache.size).toBe(2);
    expect(cache.get("github", "one")).toBeNull();
    expect(cache.get("github", "three")).not.toBeNull();
  });
});

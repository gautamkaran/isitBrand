import { describe, expect, it } from "vitest";

import {
  assertValidPlatforms,
  assertValidUsername,
  normalizeUsername,
  parseCheckBody,
} from "../src/shared/validation.js";

describe("username normalization and validation", () => {
  it("trims whitespace and removes one leading @", () => {
    expect(normalizeUsername("  @sample_name  ")).toBe("sample_name");
    expect(normalizeUsername("sample_name")).toBe("sample_name");
    expect(normalizeUsername("@@sample")).toBe("@sample");
  });

  it("rejects empty, oversized, and unsupported usernames", () => {
    expect(() => assertValidUsername("   ")).toThrow(/Enter a username/);
    expect(() => assertValidUsername("bad name")).toThrow(/1–39/);
    expect(() => assertValidUsername("a".repeat(40))).toThrow(/1–39/);
    expect(assertValidUsername("@valid.name-1")).toBe("valid.name-1");
  });
});

describe("platform validation", () => {
  it("accepts known platforms and removes duplicates", () => {
    expect(assertValidPlatforms(["github", "github", "x"])).toEqual([
      "github",
      "x",
    ]);
  });

  it("rejects unknown platforms and empty selections", () => {
    expect(() => assertValidPlatforms([])).toThrow(/at least one platform/);
    expect(() => assertValidPlatforms(["myspace"])).toThrow(/not supported/);
    expect(() => assertValidPlatforms("github")).toThrow(/at least one/);
  });
});

describe("parseCheckBody", () => {
  it("accepts the documented request shape", () => {
    expect(
      parseCheckBody({ username: "@sample_name", platforms: ["github"] }),
    ).toEqual({ username: "sample_name", platforms: ["github"] });
  });

  it("rejects unexpected fields and non-object bodies", () => {
    expect(() =>
      parseCheckBody({ username: "sample", platforms: ["x"], extra: true }),
    ).toThrow(/Unexpected field/);
    expect(() => parseCheckBody(null)).toThrow(/JSON object/);
    expect(() => parseCheckBody([{ username: "sample" }])).toThrow(
      /JSON object/,
    );
  });
});

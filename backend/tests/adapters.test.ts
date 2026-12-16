import { afterEach, describe, expect, it, vi } from "vitest";

import { GitHubAdapter } from "../src/platform-adapters/github.adapter.js";
import { InstagramAdapter } from "../src/platform-adapters/instagram.adapter.js";
import { XAdapter } from "../src/platform-adapters/x.adapter.js";
import { YouTubeAdapter } from "../src/platform-adapters/youtube.adapter.js";

const signal = () => AbortSignal.timeout(1000);

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("GitHubAdapter", () => {
  const adapter = new GitHubAdapter(null);

  it("validates GitHub username rules", () => {
    expect(adapter.validateUsername("sample-name")).toBe(true);
    expect(adapter.validateUsername("-sample")).toBe(false);
    expect(adapter.validateUsername("sample--name")).toBe(false);
    expect(adapter.validateUsername("sample_name")).toBe(false);
    expect(adapter.validateUsername("a".repeat(40))).toBe(false);
  });

  it("returns invalid_format without a network request", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    const result = await adapter.check("bad_name", signal());

    expect(result.status).toBe("invalid_format");
    expect(result.checkedAt).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("maps 200 to taken and 404 to likely available", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(null, { status: 200 })),
    );
    expect((await adapter.check("sample", signal())).status).toBe("taken");

    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(null, { status: 404 })),
    );
    expect((await adapter.check("sample", signal())).status).toBe(
      "likely_available",
    );
  });

  it("maps rate limits and network failures to unknown", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(null, { status: 429 })),
    );
    expect((await adapter.check("sample", signal())).status).toBe("unknown");

    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new Error("network down");
      }),
    );
    expect((await adapter.check("sample", signal())).status).toBe("unknown");
  });
});

describe("YouTubeAdapter", () => {
  const adapter = new YouTubeAdapter();

  it("validates handle rules", () => {
    expect(adapter.validateUsername("sample_name")).toBe(true);
    expect(adapter.validateUsername("ab")).toBe(false);
    expect(adapter.validateUsername(".sample")).toBe(false);
    expect(adapter.validateUsername("sample.")).toBe(false);
    expect(adapter.validateUsername("sample name")).toBe(false);
  });

  it("maps 200 to taken and 404 to likely available", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("<html></html>", { status: 200 })),
    );
    expect((await adapter.check("sample", signal())).status).toBe("taken");

    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(null, { status: 404 })),
    );
    expect((await adapter.check("sample", signal())).status).toBe(
      "likely_available",
    );
  });
});

describe("Instagram and X adapters", () => {
  it("validate formats and never claim availability without a check", async () => {
    const instagram = new InstagramAdapter();
    const x = new XAdapter();

    expect(instagram.validateUsername("sample.name")).toBe(true);
    expect(instagram.validateUsername(".sample")).toBe(false);
    expect(instagram.validateUsername("sample..name")).toBe(false);

    expect((await instagram.check("sample", signal())).status).toBe("unknown");
    expect((await x.check("sample", signal())).status).toBe("unknown");
    expect((await x.check("abc", signal())).status).toBe("invalid_format");
    expect((await x.check("sample_name", signal())).status).toBe("unknown");
  });
});

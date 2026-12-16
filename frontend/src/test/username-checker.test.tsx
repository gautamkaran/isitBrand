import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import Home from "../app/page";
import type {
  CheckResponse,
  CheckStatus,
  PlatformCheckResult,
} from "../lib/api-client";
import type { PlatformId } from "../lib/platforms";

const profileUrls: Record<PlatformId, (username: string) => string> = {
  youtube: (username) => `https://www.youtube.com/@${username}`,
  instagram: (username) => `https://www.instagram.com/${username}/`,
  x: (username) => `https://x.com/${username}`,
  github: (username) => `https://github.com/${username}`,
};

function makeResult(
  platform: PlatformId,
  status: CheckStatus,
  username: string,
): PlatformCheckResult {
  return {
    platform,
    status,
    checkedAt: status === "invalid_format" ? null : "2026-12-16T12:00:00.000Z",
    profileUrl: profileUrls[platform](username),
    message:
      status === "unknown"
        ? "The platform did not provide enough information to verify this username."
        : "A public profile appears to exist.",
  };
}

function mockApi(
  statusFor: (platform: PlatformId) => CheckStatus = () => "unknown",
) {
  const fetchMock = vi.fn(
    async (_url: string, init?: RequestInit): Promise<Response> => {
      const body = JSON.parse(String(init?.body)) as {
        username: string;
        platforms: PlatformId[];
      };
      const payload: CheckResponse = {
        username: body.username,
        results: body.platforms.map((platform) =>
          makeResult(platform, statusFor(platform), body.username),
        ),
      };

      return {
        ok: true,
        status: 200,
        json: async () => payload,
      } as Response;
    },
  );

  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

function usernameInput() {
  return screen.getByRole("textbox", { name: "Your username" });
}

beforeEach(() => {
  mockApi();
});

afterEach(() => {
  cleanup();
  window.sessionStorage.clear();
  vi.unstubAllGlobals();
});

describe("username checker form", () => {
  it("checks the selected platforms and never presents unknown as available", async () => {
    const user = userEvent.setup();
    render(<Home />);

    await user.type(usernameInput(), "creator_test");

    const results = await screen.findByRole(
      "region",
      { name: "@creator_test" },
      { timeout: 3000 },
    );

    expect(within(results).getAllByText("Unknown")).toHaveLength(4);
    expect(within(results).queryByText(/likely available/i)).toBeNull();
    expect(within(results).getByText(/estimates, not guarantees/)).toBeTruthy();
  });

  it("shows taken results with a profile link", async () => {
    mockApi((platform) =>
      platform === "github" ? "taken" : "likely_available",
    );
    const user = userEvent.setup();
    render(<Home />);

    await user.type(usernameInput(), "brandname");

    const results = await screen.findByRole(
      "region",
      { name: "@brandname" },
      { timeout: 3000 },
    );

    expect(within(results).getByText("Taken")).toBeTruthy();
    expect(within(results).getAllByText("Likely available")).toHaveLength(3);

    const links = within(results).getAllByRole("link", {
      name: /View profile/,
    });
    const githubLink = links.find(
      (link) => link.getAttribute("href") === "https://github.com/brandname",
    );
    expect(githubLink).toBeTruthy();
  });

  it("limits results to selected platforms and clears them when the input changes", async () => {
    const user = userEvent.setup();
    render(<Home />);

    await user.click(screen.getByRole("checkbox", { name: "YouTube" }));
    await user.click(screen.getByRole("checkbox", { name: "Instagram" }));
    await user.click(screen.getByRole("checkbox", { name: "X" }));
    await user.type(usernameInput(), "brandname");

    const results = await screen.findByRole(
      "region",
      { name: "@brandname" },
      { timeout: 3000 },
    );
    expect(within(results).getAllByRole("listitem")).toHaveLength(1);
    expect(within(results).getByText("GitHub")).toBeTruthy();

    await user.clear(usernameInput());
    await user.type(usernameInput(), "anothername");

    expect(screen.queryByRole("region", { name: "@brandname" })).toBeNull();
  });

  it("announces usernames containing unsupported characters", async () => {
    const user = userEvent.setup();
    render(<Home />);

    await user.type(usernameInput(), "bad name");
    await user.click(screen.getByRole("button", { name: "Check names" }));

    expect(screen.getByRole("alert").textContent).toContain(
      "Enter 1–39 letters",
    );
    expect(screen.queryByText("Check results")).toBeNull();
  });

  it("requires at least one selected platform", async () => {
    const user = userEvent.setup();
    render(<Home />);

    for (const platform of ["YouTube", "Instagram", "X", "GitHub"]) {
      await user.click(screen.getByRole("checkbox", { name: platform }));
    }

    await user.type(usernameInput(), "brandname");
    await user.click(screen.getByRole("button", { name: "Check names" }));

    expect(screen.getByRole("alert").textContent).toContain(
      "Choose at least one platform",
    );
  });

  it("restores a pending username after sign-in and rechecks it", async () => {
    mockApi((platform) => (platform === "github" ? "taken" : "unknown"));
    window.sessionStorage.setItem(
      "isitbrand:pending-save",
      JSON.stringify({ username: "carryover", platforms: ["github"] }),
    );

    render(<Home />);

    await waitFor(() => {
      expect((usernameInput() as HTMLInputElement).value).toBe("carryover");
    });
    expect(
      (screen.getByRole("checkbox", { name: "GitHub" }) as HTMLInputElement)
        .checked,
    ).toBe(true);
    expect(
      (screen.getByRole("checkbox", { name: "YouTube" }) as HTMLInputElement)
        .checked,
    ).toBe(false);

    const results = await screen.findByRole(
      "region",
      { name: "@carryover" },
      { timeout: 3000 },
    );
    expect(within(results).getByText("Taken")).toBeTruthy();
  });

  it("shows the backend error message when the API fails", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        ok: false,
        status: 429,
        json: async () => ({
          error: { code: "RATE_LIMITED", message: "Too many checks." },
        }),
      })),
    );

    const user = userEvent.setup();
    render(<Home />);

    await user.type(usernameInput(), "brandname");

    expect(await screen.findByText("Too many checks.")).toBeTruthy();
  });
});

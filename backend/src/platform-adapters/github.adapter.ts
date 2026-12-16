import { env } from "../config/env.js";
import {
  availableResult,
  invalidFormat,
  takenResult,
  unknownResult,
  type PlatformAdapter,
} from "./platform-adapter.js";

const GITHUB_USERNAME = /^[A-Za-z0-9]+(?:-[A-Za-z0-9]+)*$/;
const MAX_LENGTH = 39;
const USER_AGENT = "IsItBrand/0.1 (+https://isitbrand.local)";

export class GitHubAdapter implements PlatformAdapter {
  readonly id = "github" as const;

  constructor(private readonly token: string | null = env.githubToken) {}

  validateUsername(username: string): boolean {
    return (
      username.length >= 1 &&
      username.length <= MAX_LENGTH &&
      GITHUB_USERNAME.test(username)
    );
  }

  buildProfileUrl(username: string): string {
    return `https://github.com/${encodeURIComponent(username)}`;
  }

  async check(username: string, signal: AbortSignal) {
    const profileUrl = this.buildProfileUrl(username);

    if (!this.validateUsername(username)) {
      return invalidFormat(
        this.id,
        profileUrl,
        "GitHub usernames are 1–39 letters, numbers, or single hyphens, and cannot start or end with a hyphen.",
      );
    }

    const headers: Record<string, string> = {
      Accept: "application/vnd.github+json",
      "User-Agent": USER_AGENT,
      "X-GitHub-Api-Version": "2022-11-28",
    };
    if (this.token) {
      headers.Authorization = `Bearer ${this.token}`;
    }

    try {
      const response = await fetch(
        `https://api.github.com/users/${encodeURIComponent(username)}`,
        { headers, signal, redirect: "manual" },
      );

      // Release the body; only the status code matters here.
      await response.body?.cancel();

      if (response.status === 200) {
        return takenResult(this.id, profileUrl);
      }
      if (response.status === 404) {
        return availableResult(this.id, profileUrl);
      }
      if (response.status === 403 || response.status === 429) {
        return unknownResult(
          this.id,
          profileUrl,
          "GitHub rate-limited the check. Try again in a little while.",
          new Date().toISOString(),
        );
      }
      return unknownResult(
        this.id,
        profileUrl,
        "GitHub returned an unexpected response, so availability is unknown.",
        new Date().toISOString(),
      );
    } catch {
      return unknownResult(
        this.id,
        profileUrl,
        "The GitHub check timed out or could not be completed.",
        new Date().toISOString(),
      );
    }
  }
}

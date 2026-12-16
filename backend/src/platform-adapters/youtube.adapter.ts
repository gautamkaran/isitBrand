import {
  availableResult,
  invalidFormat,
  takenResult,
  unknownResult,
  type PlatformAdapter,
} from "./platform-adapter.js";

/**
 * YouTube handle rules: 3–30 characters, letters/numbers/periods/underscores/
 * hyphens, must start and end with a letter or number.
 */
const YOUTUBE_HANDLE = /^[A-Za-z0-9](?:[A-Za-z0-9._-]{1,28}[A-Za-z0-9])?$/;
const MAX_LENGTH = 30;
const USER_AGENT =
  "Mozilla/5.0 (compatible; IsItBrand/0.1; +https://isitbrand.local)";

export class YouTubeAdapter implements PlatformAdapter {
  readonly id = "youtube" as const;

  validateUsername(username: string): boolean {
    return (
      username.length >= 3 &&
      username.length <= MAX_LENGTH &&
      YOUTUBE_HANDLE.test(username)
    );
  }

  buildProfileUrl(username: string): string {
    return `https://www.youtube.com/@${encodeURIComponent(username)}`;
  }

  async check(username: string, signal: AbortSignal) {
    const profileUrl = this.buildProfileUrl(username);

    if (!this.validateUsername(username)) {
      return invalidFormat(
        this.id,
        profileUrl,
        "YouTube handles are 3–30 letters, numbers, periods, underscores, or hyphens, and cannot start or end with a symbol.",
      );
    }

    try {
      const response = await fetch(profileUrl, {
        method: "GET",
        headers: {
          "User-Agent": USER_AGENT,
          Accept: "text/html,application/xhtml+xml",
          "Accept-Language": "en-US,en;q=0.8",
        },
        signal,
        redirect: "follow",
      });

      // We only need the status code, so discard the page body.
      await response.body?.cancel();

      if (response.status === 200) {
        return takenResult(this.id, profileUrl);
      }
      if (response.status === 404) {
        return availableResult(this.id, profileUrl);
      }
      if (response.status === 429) {
        return unknownResult(
          this.id,
          profileUrl,
          "YouTube rate-limited the check. Try again in a little while.",
          new Date().toISOString(),
        );
      }
      return unknownResult(
        this.id,
        profileUrl,
        "YouTube returned an unexpected response, so availability is unknown.",
        new Date().toISOString(),
      );
    } catch {
      return unknownResult(
        this.id,
        profileUrl,
        "The YouTube check timed out or could not be completed.",
        new Date().toISOString(),
      );
    }
  }
}

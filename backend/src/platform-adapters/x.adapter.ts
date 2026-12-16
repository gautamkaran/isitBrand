import {
  invalidFormat,
  unknownResult,
  type PlatformAdapter,
} from "./platform-adapter.js";

const X_USERNAME = /^[A-Za-z0-9_]+$/;
const MIN_LENGTH = 4;
const MAX_LENGTH = 15;

/**
 * X blocks unauthenticated automated lookups, so a status code is not reliable
 * evidence. Until a permitted lookup method is verified, this adapter only
 * validates the format and returns `unknown`.
 */
export class XAdapter implements PlatformAdapter {
  readonly id = "x" as const;

  validateUsername(username: string): boolean {
    return (
      username.length >= MIN_LENGTH &&
      username.length <= MAX_LENGTH &&
      X_USERNAME.test(username)
    );
  }

  buildProfileUrl(username: string): string {
    return `https://x.com/${encodeURIComponent(username)}`;
  }

  async check(username: string, _signal: AbortSignal) {
    const profileUrl = this.buildProfileUrl(username);

    if (!this.validateUsername(username)) {
      return invalidFormat(
        this.id,
        profileUrl,
        "X usernames are 4–15 letters, numbers, or underscores.",
      );
    }

    return unknownResult(
      this.id,
      profileUrl,
      "Automatic X checks are not enabled yet. Open the profile link to confirm.",
    );
  }
}

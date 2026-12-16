import {
  invalidFormat,
  unknownResult,
  type PlatformAdapter,
} from "./platform-adapter.js";

const INSTAGRAM_USERNAME = /^[A-Za-z0-9._]+$/;
const MAX_LENGTH = 30;

/**
 * Instagram serves a login wall to non-browser clients, so a status code alone
 * cannot prove whether a profile exists. Until a permitted lookup method is
 * verified, this adapter only validates the format and returns `unknown`.
 */
export class InstagramAdapter implements PlatformAdapter {
  readonly id = "instagram" as const;

  validateUsername(username: string): boolean {
    return (
      username.length >= 1 &&
      username.length <= MAX_LENGTH &&
      INSTAGRAM_USERNAME.test(username) &&
      !username.startsWith(".") &&
      !username.endsWith(".") &&
      !username.includes("..")
    );
  }

  buildProfileUrl(username: string): string {
    return `https://www.instagram.com/${encodeURIComponent(username)}/`;
  }

  async check(username: string, _signal: AbortSignal) {
    const profileUrl = this.buildProfileUrl(username);

    if (!this.validateUsername(username)) {
      return invalidFormat(
        this.id,
        profileUrl,
        "Instagram usernames are up to 30 letters, numbers, periods, or underscores, and cannot start or end with a period.",
      );
    }

    return unknownResult(
      this.id,
      profileUrl,
      "Automatic Instagram checks are not enabled yet. Open the profile link to confirm.",
    );
  }
}

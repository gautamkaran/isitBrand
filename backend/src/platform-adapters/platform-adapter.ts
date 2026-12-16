import type {
  PlatformCheckResult,
  PlatformId,
} from "../shared/types.js";

export interface PlatformAdapter {
  readonly id: PlatformId;
  validateUsername(username: string): boolean;
  buildProfileUrl(username: string): string;
  /**
   * Performs the permitted lookup for this platform. Must never resolve to
   * `likely_available` purely because the request failed; failures map to
   * `unknown`.
   */
  check(username: string, signal: AbortSignal): Promise<PlatformCheckResult>;
}

export function invalidFormat(
  platform: PlatformId,
  profileUrl: string,
  message: string,
): PlatformCheckResult {
  return {
    platform,
    status: "invalid_format",
    checkedAt: null,
    profileUrl,
    message,
  };
}

export function unknownResult(
  platform: PlatformId,
  profileUrl: string,
  message = "The platform did not provide enough information to verify this username.",
  checkedAt: string | null = null,
): PlatformCheckResult {
  return { platform, status: "unknown", checkedAt, profileUrl, message };
}

export function takenResult(
  platform: PlatformId,
  profileUrl: string,
  message = "A public profile appears to exist.",
): PlatformCheckResult {
  return {
    platform,
    status: "taken",
    checkedAt: new Date().toISOString(),
    profileUrl,
    message,
  };
}

export function availableResult(
  platform: PlatformId,
  profileUrl: string,
  message = "No matching public profile was found. The name may still be reserved.",
): PlatformCheckResult {
  return {
    platform,
    status: "likely_available",
    checkedAt: new Date().toISOString(),
    profileUrl,
    message,
  };
}

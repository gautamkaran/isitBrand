export const PLATFORM_IDS = [
  "youtube",
  "instagram",
  "x",
  "github",
] as const;

export type PlatformId = (typeof PLATFORM_IDS)[number];

export type CheckStatus =
  | "taken"
  | "likely_available"
  | "unknown"
  | "invalid_format";

export interface PlatformCheckResult {
  platform: PlatformId;
  status: CheckStatus;
  /** ISO-8601 UTC timestamp, or null when no lookup was performed. */
  checkedAt: string | null;
  profileUrl: string;
  message: string;
}

export interface CheckResponse {
  username: string;
  results: PlatformCheckResult[];
}

export interface CheckInput {
  username: string;
  platforms: PlatformId[];
}

export function isPlatformId(value: unknown): value is PlatformId {
  return (
    typeof value === "string" &&
    (PLATFORM_IDS as readonly string[]).includes(value)
  );
}

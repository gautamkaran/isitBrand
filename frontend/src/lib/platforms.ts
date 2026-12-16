export const PLATFORM_IDS = [
  "youtube",
  "instagram",
  "x",
  "github",
] as const;

export type PlatformId = (typeof PLATFORM_IDS)[number];

export const PLATFORMS: ReadonlyArray<{
  id: PlatformId;
  name: string;
}> = [
  { id: "youtube", name: "YouTube" },
  { id: "instagram", name: "Instagram" },
  { id: "x", name: "X" },
  { id: "github", name: "GitHub" },
];

export const COMMON_USERNAME_PATTERN = /^[\p{L}\p{N}._-]{1,39}$/u;

export function normalizeUsername(input: string): string {
  const trimmed = input.trim();
  return trimmed.startsWith("@") ? trimmed.slice(1) : trimmed;
}

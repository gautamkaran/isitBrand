import { PLATFORM_IDS, type PlatformId } from "./platforms";

const STORAGE_KEY = "isitbrand:pending-save";

export interface PendingSave {
  username: string;
  platforms: PlatformId[];
}

/**
 * Keeps a check result across the sign-in/registration redirect so the visitor
 * returns to the same username instead of typing it again.
 */
export function storePendingSave(draft: PendingSave): void {
  try {
    window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(draft));
  } catch {
    // Private browsing or disabled storage: the redirect still works.
  }
}

export function takePendingSave(): PendingSave | null {
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return null;
    }
    window.sessionStorage.removeItem(STORAGE_KEY);

    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null) {
      return null;
    }

    const { username, platforms } = parsed as {
      username?: unknown;
      platforms?: unknown;
    };
    if (typeof username !== "string" || !Array.isArray(platforms)) {
      return null;
    }

    const valid = platforms.filter(
      (platform): platform is PlatformId =>
        typeof platform === "string" &&
        PLATFORM_IDS.includes(platform as PlatformId),
    );
    if (valid.length === 0) {
      return null;
    }

    return { username, platforms: valid };
  } catch {
    return null;
  }
}

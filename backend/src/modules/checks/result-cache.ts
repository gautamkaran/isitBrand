import type { PlatformCheckResult } from "../../shared/types.js";

interface CacheEntry {
  expiresAt: number;
  result: PlatformCheckResult;
}

/**
 * Bounded, in-process cache for clear `taken` / `likely_available` results.
 * This is ephemeral and must never be treated as user search history.
 */
export class ResultCache {
  private readonly entries = new Map<string, CacheEntry>();

  constructor(
    private readonly ttlMs: number,
    private readonly maxEntries: number,
    private readonly now: () => number = Date.now,
  ) {}

  private key(platform: string, normalizedUsername: string): string {
    return `${platform}:${normalizedUsername}`;
  }

  get(
    platform: string,
    normalizedUsername: string,
  ): PlatformCheckResult | null {
    if (this.ttlMs <= 0) {
      return null;
    }

    const key = this.key(platform, normalizedUsername);
    const entry = this.entries.get(key);
    if (!entry) {
      return null;
    }
    if (entry.expiresAt <= this.now()) {
      this.entries.delete(key);
      return null;
    }

    return { ...entry.result };
  }

  set(
    platform: string,
    normalizedUsername: string,
    result: PlatformCheckResult,
  ): void {
    if (
      this.ttlMs <= 0 ||
      this.maxEntries <= 0 ||
      (result.status !== "taken" && result.status !== "likely_available")
    ) {
      return;
    }

    const key = this.key(platform, normalizedUsername);
    if (!this.entries.has(key) && this.entries.size >= this.maxEntries) {
      const oldestKey = this.entries.keys().next().value;
      if (oldestKey !== undefined) {
        this.entries.delete(oldestKey);
      }
    }

    this.entries.set(key, {
      expiresAt: this.now() + this.ttlMs,
      result,
    });
  }

  get size(): number {
    return this.entries.size;
  }

  clear(): void {
    this.entries.clear();
  }
}

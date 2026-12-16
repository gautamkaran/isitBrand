import type { PlatformAdapter } from "../../platform-adapters/platform-adapter.js";
import { unknownResult } from "../../platform-adapters/platform-adapter.js";
import type {
  CheckResponse,
  PlatformCheckResult,
  PlatformId,
} from "../../shared/types.js";
import { ResultCache } from "./result-cache.js";

export interface CheckServiceDeps {
  adapters: Record<PlatformId, PlatformAdapter>;
  cache: ResultCache;
  timeoutMs: number;
}

export class UsernameCheckService {
  constructor(private readonly deps: CheckServiceDeps) {}

  async check(
    username: string,
    platforms: PlatformId[],
  ): Promise<CheckResponse> {
    const results = await Promise.all(
      platforms.map((platform) => this.checkOne(platform, username)),
    );

    return { username, results };
  }

  private async checkOne(
    platform: PlatformId,
    username: string,
  ): Promise<PlatformCheckResult> {
    const adapter = this.deps.adapters[platform];
    if (!adapter) {
      return unknownResult(
        platform,
        "",
        "This platform is not available.",
      );
    }

    const normalizedUsername = username.toLowerCase();
    const cached = this.deps.cache.get(platform, normalizedUsername);
    if (cached) {
      return cached;
    }

    let result: PlatformCheckResult;
    try {
      const signal = AbortSignal.timeout(this.deps.timeoutMs);
      result = await adapter.check(username, signal);
    } catch {
      result = unknownResult(
        platform,
        adapter.buildProfileUrl(username),
        "The platform check timed out or could not be completed.",
        new Date().toISOString(),
      );
    }

    this.deps.cache.set(platform, normalizedUsername, result);
    return result;
  }
}

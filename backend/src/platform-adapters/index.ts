import type { PlatformId } from "../shared/types.js";
import { GitHubAdapter } from "./github.adapter.js";
import { InstagramAdapter } from "./instagram.adapter.js";
import type { PlatformAdapter } from "./platform-adapter.js";
import { XAdapter } from "./x.adapter.js";
import { YouTubeAdapter } from "./youtube.adapter.js";

export function createAdapters(): Record<PlatformId, PlatformAdapter> {
  return {
    youtube: new YouTubeAdapter(),
    instagram: new InstagramAdapter(),
    x: new XAdapter(),
    github: new GitHubAdapter(),
  };
}

export type { PlatformAdapter } from "./platform-adapter.js";

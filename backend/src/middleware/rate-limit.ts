import type { NextFunction, Request, Response } from "express";

import { ApiError } from "../shared/errors.js";

interface Window {
  count: number;
  resetAt: number;
}

export interface RateLimiterOptions {
  windowMs: number;
  max: number;
  now?: () => number;
  keyGenerator?: (req: Request) => string;
}

export function createRateLimiter({
  windowMs,
  max,
  now = Date.now,
  keyGenerator,
}: RateLimiterOptions) {
  const windows = new Map<string, Window>();

  return function rateLimit(
    req: Request,
    res: Response,
    next: NextFunction,
  ): void {
    const identity =
      keyGenerator?.(req) ?? req.ip ?? req.socket.remoteAddress ?? "unknown";
    const currentTime = now();

    // Keep the map from growing without bound on a long-running instance.
    if (windows.size > 10_000) {
      for (const [key, value] of windows) {
        if (value.resetAt <= currentTime) {
          windows.delete(key);
        }
      }
    }

    let entry = windows.get(identity);
    if (!entry || entry.resetAt <= currentTime) {
      entry = { count: 0, resetAt: currentTime + windowMs };
      windows.set(identity, entry);
    }

    entry.count += 1;

    const remaining = Math.max(0, max - entry.count);
    res.setHeader("X-RateLimit-Limit", String(max));
    res.setHeader("X-RateLimit-Remaining", String(remaining));
    res.setHeader(
      "X-RateLimit-Reset",
      String(Math.ceil(entry.resetAt / 1000)),
    );

    if (entry.count > max) {
      const retryAfter = Math.max(
        1,
        Math.ceil((entry.resetAt - currentTime) / 1000),
      );
      res.setHeader("Retry-After", String(retryAfter));
      next(
        new ApiError(
          429,
          "RATE_LIMITED",
          "Too many checks. Please wait a moment and try again.",
        ),
      );
      return;
    }

    next();
  };
}

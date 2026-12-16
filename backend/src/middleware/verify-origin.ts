import type { RequestHandler } from "express";

import { ApiError } from "../shared/errors.js";

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

/**
 * CSRF defense-in-depth: when a browser supplies an Origin header on a
 * state-changing request, it must match the configured frontend origin.
 * Combined with SameSite=Lax session cookies.
 */
export function verifyOrigin(allowedOrigins: string[]): RequestHandler {
  return (req, _res, next) => {
    if (SAFE_METHODS.has(req.method)) {
      next();
      return;
    }

    const origin = req.headers.origin;
    if (!origin) {
      next();
      return;
    }

    let normalized: string;
    try {
      normalized = new URL(origin).origin;
    } catch {
      next(
        new ApiError(403, "ORIGIN_NOT_ALLOWED", "This origin is not allowed."),
      );
      return;
    }

    if (!allowedOrigins.includes(normalized)) {
      next(
        new ApiError(403, "ORIGIN_NOT_ALLOWED", "This origin is not allowed."),
      );
      return;
    }

    next();
  };
}

import type { Request, RequestHandler } from "express";

import type { Session, User } from "../database/records.js";
import type { AuthService } from "../modules/auth/auth.service.js";
import { readSessionCookie } from "../modules/auth/session-cookie.js";
import { ApiError } from "../shared/errors.js";

declare global {
  namespace Express {
    interface Request {
      auth?: { user: User; session: Session };
    }
  }
}

export function createRequireAuth(authService: AuthService): RequestHandler {
  return async (req: Request, _res, next) => {
    try {
      const token = readSessionCookie(
        req.cookies as Record<string, string> | undefined,
      );
      if (!token) {
        throw new ApiError(
          401,
          "UNAUTHENTICATED",
          "Sign in to continue.",
        );
      }

      const auth = await authService.authenticate(token);
      if (!auth) {
        throw new ApiError(
          401,
          "UNAUTHENTICATED",
          "Your session has expired. Sign in again.",
        );
      }

      req.auth = auth;
      next();
    } catch (error) {
      next(error);
    }
  };
}

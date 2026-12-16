import { Router } from "express";
import type { RequestHandler } from "express";

import { toPublicUser } from "../database/records.js";
import type { AuthService } from "../modules/auth/auth.service.js";
import { parseCredentials } from "../modules/auth/auth.service.js";
import {
  clearSessionCookie,
  readSessionCookie,
  setSessionCookie,
} from "../modules/auth/session-cookie.js";

export function createAuthRouter(
  authService: AuthService,
  requireAuth: RequestHandler,
): Router {
  const router = Router();

  router.post("/register", async (req, res, next) => {
    try {
      const credentials = parseCredentials(req.body);
      const result = await authService.register(credentials);
      setSessionCookie(res, result.token);
      res.status(201).json({ user: result.user });
    } catch (error) {
      next(error);
    }
  });

  router.post("/login", async (req, res, next) => {
    try {
      const credentials = parseCredentials(req.body);
      const result = await authService.login(credentials);
      setSessionCookie(res, result.token);
      res.status(200).json({ user: result.user });
    } catch (error) {
      next(error);
    }
  });

  router.post("/logout", async (req, res, next) => {
    try {
      const token = readSessionCookie(
        req.cookies as Record<string, string> | undefined,
      );
      if (token) {
        await authService.logout(token);
      }
      clearSessionCookie(res);
      res.status(204).end();
    } catch (error) {
      next(error);
    }
  });

  router.get("/me", requireAuth, (req, res) => {
    if (!req.auth) {
      res.status(401).json({
        error: {
          code: "UNAUTHENTICATED",
          message: "Sign in to continue.",
          requestId: String(res.locals.requestId ?? ""),
        },
      });
      return;
    }

    res.status(200).json({ user: toPublicUser(req.auth.user) });
  });

  return router;
}

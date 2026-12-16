import { Router } from "express";
import type { Request, RequestHandler } from "express";

import type { SavedUsernameService } from "../modules/saved/saved.service.js";
import {
  parseCreateSavedBody,
  parseListSavedQuery,
  parseUpdateSavedBody,
} from "../modules/saved/validation.js";
import { ApiError } from "../shared/errors.js";

function userIdFrom(req: Request): string {
  if (!req.auth) {
    throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue.");
  }
  return req.auth.user.id;
}

export function createSavedRouter(
  service: SavedUsernameService,
  requireAuth: RequestHandler,
  recheckLimiter: RequestHandler,
): Router {
  const router = Router();
  router.use(requireAuth);

  router.get("/export", async (req, res, next) => {
    try {
      const items = await service.export(userIdFrom(req));
      res.setHeader("Cache-Control", "no-store");
      res
        .status(200)
        .json({ exportedAt: new Date().toISOString(), items });
    } catch (error) {
      next(error);
    }
  });

  router.get("/", async (req, res, next) => {
    try {
      const query = parseListSavedQuery(req.query);
      const page = await service.list(userIdFrom(req), query);
      res.setHeader("Cache-Control", "no-store");
      res.status(200).json(page);
    } catch (error) {
      next(error);
    }
  });

  router.post("/", async (req, res, next) => {
    try {
      const input = parseCreateSavedBody(req.body);
      const item = await service.create(userIdFrom(req), input);
      res.status(201).json({ item });
    } catch (error) {
      next(error);
    }
  });

  router.patch("/:id", async (req, res, next) => {
    try {
      const input = parseUpdateSavedBody(req.body);
      const item = await service.update(
        userIdFrom(req),
        String(req.params.id),
        input,
      );
      res.status(200).json({ item });
    } catch (error) {
      next(error);
    }
  });

  router.post("/:id/recheck", recheckLimiter, async (req, res, next) => {
    try {
      const item = await service.recheck(
        userIdFrom(req),
        String(req.params.id),
      );
      res.status(200).json({ item });
    } catch (error) {
      next(error);
    }
  });

  router.delete("/:id", async (req, res, next) => {
    try {
      await service.delete(userIdFrom(req), String(req.params.id));
      res.status(204).end();
    } catch (error) {
      next(error);
    }
  });

  return router;
}

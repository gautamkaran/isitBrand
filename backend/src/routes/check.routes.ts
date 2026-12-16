import { Router } from "express";

import type { NextFunction, Request, Response } from "express";

import type { UsernameCheckService } from "../modules/checks/check.service.js";
import { parseCheckBody } from "../shared/validation.js";

export function createCheckRouter(
  checkService: UsernameCheckService,
  rateLimiter: (req: Request, res: Response, next: NextFunction) => void,
): Router {
  const router = Router();

  router.post("/", rateLimiter, async (req, res, next) => {
    try {
      const input = parseCheckBody(req.body);
      const response = await checkService.check(
        input.username,
        input.platforms,
      );

      res.setHeader("Cache-Control", "no-store");
      res.status(200).json(response);
    } catch (error) {
      next(error);
    }
  });

  return router;
}

import type { NextFunction, Request, Response } from "express";

import { env, newRequestId } from "../config/env.js";

export function requestId(
  _req: Request,
  res: Response,
  next: NextFunction,
): void {
  const id = newRequestId();
  res.locals.requestId = id;
  res.setHeader(env.requestIdHeader, id);
  next();
}

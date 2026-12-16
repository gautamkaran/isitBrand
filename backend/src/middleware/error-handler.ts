import type { NextFunction, Request, Response } from "express";

import { ApiError, type ApiErrorBody } from "../shared/errors.js";

interface HttpBodyError extends Error {
  status?: number;
  statusCode?: number;
  type?: string;
}

function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) {
    return error;
  }

  const candidate = error as HttpBodyError | undefined;
  const status = candidate?.status ?? candidate?.statusCode;

  if (candidate?.type === "entity.too.large" || status === 413) {
    return new ApiError(
      413,
      "PAYLOAD_TOO_LARGE",
      "The request body is too large.",
    );
  }
  if (candidate?.type === "entity.parse.failed") {
    return new ApiError(400, "INVALID_JSON", "Request body must be valid JSON.");
  }

  return new ApiError(
    500,
    "INTERNAL_ERROR",
    "Something went wrong. Please try again.",
  );
}

export function notFound(
  _req: Request,
  _res: Response,
  next: NextFunction,
): void {
  next(new ApiError(404, "NOT_FOUND", "The requested endpoint was not found."));
}

export function errorHandler(
  error: unknown,
  _req: Request,
  res: Response,
  next: NextFunction,
): void {
  if (res.headersSent) {
    next(error);
    return;
  }

  const apiError = toApiError(error);
  const requestId = String(res.locals.requestId ?? "");

  if (apiError.status >= 500) {
    console.error(`[${requestId}]`, error);
  }

  const body: ApiErrorBody = {
    error: {
      code: apiError.code,
      message: apiError.message,
      requestId,
    },
  };

  res.status(apiError.status).json(body);
}

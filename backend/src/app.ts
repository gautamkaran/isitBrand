import cookieParser from "cookie-parser";
import cors from "cors";
import express from "express";

import { env } from "./config/env.js";
import { errorHandler, notFound } from "./middleware/error-handler.js";
import { createRateLimiter } from "./middleware/rate-limit.js";
import { requestId } from "./middleware/request-id.js";
import { createRequireAuth } from "./middleware/require-auth.js";
import { verifyOrigin } from "./middleware/verify-origin.js";
import { UsernameCheckService } from "./modules/checks/check.service.js";
import { ResultCache } from "./modules/checks/result-cache.js";
import type { AuthService } from "./modules/auth/auth.service.js";
import { createAdapters } from "./platform-adapters/index.js";
import { createAuthRouter } from "./routes/auth.routes.js";
import { createCheckRouter } from "./routes/check.routes.js";
import { createSavedRouter } from "./routes/saved.routes.js";
import type { SavedUsernameService } from "./modules/saved/saved.service.js";
import { ApiError } from "./shared/errors.js";

export interface AppOverrides {
  checkService?: UsernameCheckService;
  checkRateLimiter?: ReturnType<typeof createRateLimiter>;
  authService?: AuthService;
  savedService?: SavedUsernameService;
  recheckRateLimiter?: ReturnType<typeof createRateLimiter>;
}

export function createDefaultCheckService(): UsernameCheckService {
  return new UsernameCheckService({
    adapters: createAdapters(),
    cache: new ResultCache(env.check.cacheTtlMs, env.check.cacheMaxEntries),
    timeoutMs: env.check.timeoutMs,
  });
}

export function createApp(overrides: AppOverrides = {}) {
  const checkService = overrides.checkService ?? createDefaultCheckService();
  const checkRateLimiter =
    overrides.checkRateLimiter ??
    createRateLimiter({
      windowMs: env.check.rateLimitWindowMs,
      max: env.check.rateLimitMax,
    });

  const app = express();
  app.disable("x-powered-by");
  if (env.trustProxy) {
    app.set("trust proxy", 1);
  }

  app.use(requestId);
  app.use(
    cors({
      origin(origin, callback) {
        if (!origin || env.frontendOrigins.includes(origin)) {
          callback(null, true);
          return;
        }
        callback(
          new ApiError(403, "ORIGIN_NOT_ALLOWED", "This origin is not allowed."),
        );
      },
      methods: ["GET", "POST", "OPTIONS"],
      allowedHeaders: ["Content-Type", "X-Requested-With"],
      maxAge: 600,
    }),
  );
  app.use(express.json({ limit: env.requestBodyLimit }));
  app.use(cookieParser());
  app.use(verifyOrigin(env.frontendOrigins));

  app.get("/health", (_req, res) => {
    res.status(200).json({ status: "ok" });
  });

  app.use("/api/v1/check", createCheckRouter(checkService, checkRateLimiter));

  if (overrides.authService) {
    const requireAuth = createRequireAuth(overrides.authService);
    app.use(
      "/api/v1/auth",
      createAuthRouter(overrides.authService, requireAuth),
    );

    if (overrides.savedService) {
      const recheckRateLimiter =
        overrides.recheckRateLimiter ??
        createRateLimiter({
          windowMs: env.saved.recheckWindowMs,
          max: env.saved.recheckMax,
          keyGenerator: (req) => req.auth?.user.id ?? req.ip ?? "unknown",
        });
      app.use(
        "/api/v1/saved",
        createSavedRouter(
          overrides.savedService,
          requireAuth,
          recheckRateLimiter,
        ),
      );
    }
  }

  app.use(notFound);
  app.use(errorHandler);

  return app;
}

import type { CookieOptions, Response } from "express";

import { env } from "../../config/env.js";

export function sessionCookieOptions(): CookieOptions {
  return {
    httpOnly: true,
    secure: env.session.cookieSecure,
    sameSite: "lax",
    path: "/",
    maxAge: env.session.ttlSeconds * 1000,
  };
}

export function setSessionCookie(res: Response, token: string): void {
  res.cookie(env.session.cookieName, token, sessionCookieOptions());
}

export function clearSessionCookie(res: Response): void {
  const { maxAge: _maxAge, ...options } = sessionCookieOptions();
  res.clearCookie(env.session.cookieName, options);
}

export function readSessionCookie(
  cookies: Record<string, string> | undefined,
): string | null {
  const token = cookies?.[env.session.cookieName];
  return typeof token === "string" && token.length > 0 ? token : null;
}

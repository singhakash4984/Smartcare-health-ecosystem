import type { CookieOptions, Response } from "express";
import { env } from "../config/env.js";

// Single source of truth: authenticate.ts and the auth controller import these.
export const ACCESS_COOKIE = "accessToken";
export const REFRESH_COOKIE = "refreshToken";

// Refresh cookie is only sent to the auth routes (login/refresh/logout live here).
const REFRESH_PATH = "/api/v1/auth";

// Fail closed: Secure everywhere except explicitly local environments.
const isLocal = env.NODE_ENV === "development" || env.NODE_ENV === "test";

const base: CookieOptions = {
    httpOnly: true, // JS can't read it. (XSS can still USE the session.)
    secure: !isLocal,
    // No `domain`: host-only. Setting it exposes the cookie to every subdomain.
};

const accessOptions: CookieOptions = { ...base, sameSite: "lax", path: "/" };
// Refresh is only called by the SPA via fetch, never by a cross-site navigation.
const refreshOptions: CookieOptions = { ...base, sameSite: "strict", path: REFRESH_PATH };

/**
 * Access-only cookie. Used on its own by the parallel-refresh grace path in
 * refreshSession, and by setAuthCookies below, so the policy lives in one place.
 *
 * The cookie deliberately outlives the access JWT. The JWT's `exp` is the authority:
 * an expired token must reach the server and get TOKEN_EXPIRED (client refreshes).
 * If the browser deleted the cookie first, the server would see AUTH_REQUIRED instead.
 */
export function setAccessCookie(res: Response, accessToken: string): void {
    res.cookie(ACCESS_COOKIE, accessToken, {
        ...accessOptions,
        maxAge: env.REFRESH_TTL_SECONDS * 1000, // Express takes MILLISECONDS
    });
}

export function setAuthCookies(res: Response, accessToken: string, refreshToken: string): void {
    setAccessCookie(res, accessToken);
    res.cookie(REFRESH_COOKIE, refreshToken, {
        ...refreshOptions,
        maxAge: env.REFRESH_TTL_SECONDS * 1000,
    });
}

export function clearAuthCookies(res: Response): void {
    // Must match name + path (+ domain) exactly, or the browser keeps the cookie.
    res.clearCookie(ACCESS_COOKIE, accessOptions);
    res.clearCookie(REFRESH_COOKIE, refreshOptions);
}
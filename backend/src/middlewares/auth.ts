import type { RequestHandler } from "express";
import { errors as joseErrors } from "jose";
import { AppError } from "../utils/app-error.js";
import { verifyAccessToken } from "../utils/tokens.js";

const COOKIE_NAME = "accessToken";

type AuthUser = Awaited<ReturnType<typeof verifyAccessToken>>;

/** Distinguishes "this token is bad" (401) from "we failed to check it" (500). */
async function verifyOrThrow(
    token: string,
    warn: (obj: object, msg: string) => void,
): Promise<AuthUser> {
    try {
        return await verifyAccessToken(token);
    } catch (err) {
        if (err instanceof joseErrors.JWTExpired) {
            // Normal lifecycle event: the client should call /refresh.
            throw new AppError(401, "Access token expired", "TOKEN_EXPIRED");
        }
        if (err instanceof joseErrors.JOSEError) {
            // Bad signature, wrong alg, wrong issuer/audience, malformed.
            // Log the code, never the token.
            warn({ code: err.code }, "rejected access token");
            throw new AppError(401, "Invalid access token", "TOKEN_INVALID");
        }
        // DB down, network error, our own bug: surface as 500, not a fake 401.
        throw err;
    }
}

export const authenticate: RequestHandler = async (req, _res, next) => {
    // No `?.`: if cookie-parser isn't mounted, fail loudly as a 500 instead of
    // silently returning 401 to every user.
    const token: unknown = req.cookies[COOKIE_NAME];

    // typeof is required: cookie-parser turns "j:{...}" cookies into objects.
    if (typeof token !== "string" || token.length === 0) {
        throw new AppError(401, "Authentication required", "AUTH_REQUIRED");
    }

    const user = await verifyOrThrow(token, (obj, msg) => req.log.warn(obj, msg));

    req.user = user;
    req.log = req.log.child({ userId: user.id }); // every later log line carries the user
    next(); // outside any try: downstream errors must not become 401s
};
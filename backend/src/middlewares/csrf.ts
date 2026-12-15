import type { RequestHandler } from "express";
import { env } from "../config/env.js";
import { AppError } from "../utils/app-error.js";

const UNSAFE = new Set(["POST", "PUT", "PATCH", "DELETE"]);

/**
 * Mount after cookieParser(), before the routers.
 *
 * Policy: unsafe methods must come from our own origin. Browsers always send Origin
 * on cross-origin POST/PUT/PATCH/DELETE and on same-origin ones in modern engines.
 * A request with NO Origin and NO Sec-Fetch-Site is not a browser (curl, server-to-server),
 * and non-browser clients can't ride a victim's cookies, so we allow it.
 * Exact string equality: "https://app.example.com.evil.io" must not match.
 */
export const csrfGuard: RequestHandler = (req, _res, next) => {
    if (!UNSAFE.has(req.method)) return next();

    const site = req.get("sec-fetch-site");
    if (site === "cross-site") throw deny(req, "sec-fetch-site");

    const origin = req.get("origin");
    if (origin !== undefined) {
        if (origin !== env.CLIENT_URL) throw deny(req, "origin");
        return next();
    }

    // No Origin: fall back to Referer's origin if present.
    const referer = req.get("referer");
    if (referer !== undefined) {
        let refOrigin: string;
        try {
            refOrigin = new URL(referer).origin;
        } catch {
            throw deny(req, "referer");
        }
        if (refOrigin !== env.CLIENT_URL) throw deny(req, "referer");
    }
    next();
};

function deny(req: Parameters<RequestHandler>[0], reason: string) {
    req.log.warn({ reason, method: req.method, path: req.path }, "csrf rejected");
    return new AppError(403, "Request rejected", { code: "CSRF_REJECTED" });
}
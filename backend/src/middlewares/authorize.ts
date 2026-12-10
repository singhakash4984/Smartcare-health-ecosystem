import type { RequestHandler } from "express";
import { AppError } from "../utils/app-error.js";
import type { Role } from "../utils/tokens.js";

/**
 * Role gate. Mount AFTER authenticate. Prefer `router.use(authenticate)` once
 * at the top of each router so new routes are protected by default.
 *
 * This answers "may this kind of user call this endpoint?". It does NOT answer
 * "may this user touch THIS record?". Ownership belongs in the service/query layer.
 */
export const authorize = (...allowedRoles: [Role, ...Role[]]): RequestHandler => {
    // Route-definition bugs must crash at boot, not lock everyone out at runtime.
    if (allowedRoles.length === 0) {
        throw new Error("authorize() requires at least one role");
    }
    const allowed: ReadonlySet<Role> = new Set(allowedRoles);

    return (req, _res, next) => {
        const user = req.user;

        if (!user) {
            // Not a 401: the caller may be perfectly logged in. This is OUR wiring bug.
            // A plain Error reaches errorHandler as a logged 500.
            throw new Error("authorize() ran before authenticate(); fix route order");
        }

        if (!allowed.has(user.role)) {
            req.log.warn(
                {
                    userId: user.id,
                    role: user.role,
                    required: [...allowed], // logged, never sent to the client
                    method: req.method,
                    path: req.originalUrl.split("?")[0], // no query strings in logs
                },
                "authorization denied",
            );
            throw new AppError(403, "You do not have permission to do this", "FORBIDDEN");
        }

        next();
    };
};
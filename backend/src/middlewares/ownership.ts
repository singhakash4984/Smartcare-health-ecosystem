import type { RequestHandler } from "express";
import { AppError } from "../utils/app-error.js";

/**
 * Admin, or the user the :userId param refers to. Mount AFTER authenticate AND AFTER
 * validate(), so req.params.userId is already a well-formed ObjectId string.
 *
 * Why 403 and not 404: doctor ids are public (they're listed), so confirming that the
 * record exists leaks nothing. For private resources, scope the query and return 404.
 */
export const selfOrAdmin: RequestHandler = (req, _res, next) => {
    const user = req.user;
    if (!user) throw new Error("selfOrAdmin() ran before authenticate(); fix route order");

    if (user.role !== "admin" && user.id !== req.params.userId) {
        req.log.warn(
            { userId: user.id, target: req.params.userId, path: req.originalUrl.split("?")[0] },
            "ownership check denied",
        );
        throw new AppError(403, "You do not have permission to do this", "FORBIDDEN");
    }
    next();
};
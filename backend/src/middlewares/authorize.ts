import type { RequestHandler } from "express";
import { AppError } from "../utils/app-error.js";
import type { Role } from "../utils/tokens.js";

export const authorize = (...allowedRoles: Role[]) : RequestHandler => (req, _res, next) => {
    if (!req.user) throw new AppError(401, "Not authenticated");
    if (!allowedRoles.includes(req.user.role)) {
        throw new AppError(403, "You do not have permission to do this");
    }
    next();
};
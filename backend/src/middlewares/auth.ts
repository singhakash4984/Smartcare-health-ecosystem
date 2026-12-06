import type { RequestHandler } from "express";
import { AppError } from "../utils/app-error.js";
import { verifyAccessToken } from "../utils/tokens.js";

export const authenticate: RequestHandler = async (req, _res, next) => {
    const token: unknown = req.cookies?.accessToken;
    if (typeof token !== "string") throw new AppError(401, "Not authenticated");

    try {
        req.user = await verifyAccessToken(token);
    }   catch {
        throw new AppError(401, "Invalid or expired token");
    }
    next();
};
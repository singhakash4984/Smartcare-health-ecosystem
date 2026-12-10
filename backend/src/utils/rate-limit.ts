// src/utils/rate-limit.ts
import { rateLimit, type Options } from "express-rate-limit";
import { AppError } from "./app-error.js";

/** Errors go through errorHandler so every 429 has `code`, `requestId` and a JSON body. */
export const limiter = (opts: Partial<Options>) =>
    rateLimit({
        standardHeaders: "draft-7", // sends Retry-After
        legacyHeaders: false,
        handler: (_req, _res, next) =>
            next(new AppError(429, "Too many requests, try again later", { code: "RATE_LIMITED" })),
        ...opts,
    });
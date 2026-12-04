import type { ErrorRequestHandler, RequestHandler } from "express";
import { success, z } from "zod";
import { AppError } from "../utils/app-error.js";

export const notFound: RequestHandler = (req, _res, next) => {
    next(new AppError(404, `Route not found: ${req.method} ${req.originalUrl}`));
};

export const errorHandler: ErrorRequestHandler = (err, req, res, _next) => {
    if (err instanceof z.ZodError) {
        res.status(400).json({ success: false, message: "Validation failed", errors: z.flattenError(err).fieldErrors});
        return;
    }

    const status: number = err instanceof AppError ? err.statusCode : (err.status ?? 500);
    if (status >= 500 ) req.log.error(err);
    
    res.status(status).json({
        success: false,
        message: status >= 500 ? "Something went wrong" : err.message,
    });
};
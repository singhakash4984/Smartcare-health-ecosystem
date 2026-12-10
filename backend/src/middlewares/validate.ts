import type { RequestHandler } from "express";
import type { ZodType } from "zod";

interface Parts {
    params?: ZodType;
    body?: ZodType;
    query?: ZodType;
}

export const validate =
    (parts: Parts): RequestHandler =>
    (req, res, next) => {
        const input: Record<string, unknown> = {};
        // A failure throws a ZodError, which your errorHandler maps to 400 VALIDATION_ERROR.
        // Express 5: req.query is a read-only getter, so parsed output goes on res.locals.
        if (parts.params) input.params = parts.params.parse(req.params);
        if (parts.query) input.query = parts.query.parse(req.query);
        if (parts.body) input.body = parts.body.parse(req.body);
        res.locals.input = input;
        next();
    };
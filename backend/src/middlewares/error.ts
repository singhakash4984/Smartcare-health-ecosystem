import { STATUS_CODES } from "node:http";
import type { ErrorRequestHandler, RequestHandler } from "express";
import mongoose from "mongoose";
import { z } from "zod";
import { AppError } from "../utils/app-error.js";

interface ErrorBody {
    status: number;
    code: string;
    message: string;
    errors?: Record<string, unknown>;
    formErrors?: string[];
}

const INTERNAL: ErrorBody = {
    status: 500,
    code: "INTERNAL_ERROR",
    message: "Something went wrong",
};

// Only real HTTP error statuses. Anything else would make res.status() throw
// inside the error handler, and finalhandler would print a stack trace.
const isErrorStatus = (v: unknown): v is number =>
    typeof v === "number" && Number.isInteger(v) && v >= 400 && v <= 599;

const hasCode = (err: unknown, code: number): boolean =>
    typeof err === "object" && err !== null && (err as { code?: unknown }).code === code;

/** Maps ANY thrown value to a safe response. Pure, so it's table-testable. */
function normalize(err: unknown): ErrorBody {
    // 1. Our own operational errors: the only place developer-written messages are trusted.
    if (err instanceof AppError) {
        const status = isErrorStatus(err.statusCode) ? err.statusCode : 500;
        return {
            status,
            code: err.code ?? (status >= 500 ? "INTERNAL_ERROR" : "REQUEST_ERROR"),
            message: status >= 500 ? INTERNAL.message : err.message,
        };
    }

    // 2. Zod: keep both field and root-level errors.
    if (err instanceof z.ZodError) {
        const { formErrors, fieldErrors } = z.flattenError(err);
        return {
            status: 400,
            code: "VALIDATION_ERROR",
            message: "Validation failed",
            errors: fieldErrors,
            formErrors,
        };
    }

    // 3. Mongoose / MongoDB. Never echo err.message here: it names models, paths and values.
    if (err instanceof mongoose.Error.ValidationError) {
        const errors = Object.fromEntries(
            Object.entries(err.errors).map(([path, e]) => [path, [e.message]]),
        );
        return { status: 400, code: "VALIDATION_ERROR", message: "Validation failed", errors };
    }
    if (err instanceof mongoose.Error.CastError) {
        return { status: 400, code: "INVALID_INPUT", message: "Invalid identifier or value" };
    }
    if (hasCode(err, 11000)) {
        return { status: 409, code: "CONFLICT", message: "Resource already exists" };
    }
    if (
        err instanceof mongoose.Error.MongooseServerSelectionError ||
        err instanceof mongoose.mongo.MongoNetworkError
    ) {
        return { status: 503, code: "SERVICE_UNAVAILABLE", message: "Service temporarily unavailable" };
    }

    // 4. http-errors family (body-parser etc.): trust the status only if it's a valid one.
    const e = (typeof err === "object" && err !== null ? err : {}) as {
        status?: unknown;
        statusCode?: unknown;
        expose?: unknown;
        type?: unknown;
        message?: unknown;
    };
    const status = [e.status, e.statusCode].find(isErrorStatus);

    if (status !== undefined && status < 500) {
        if (e.type === "entity.parse.failed") {
            return { status: 400, code: "MALFORMED_JSON", message: "Malformed JSON body" };
        }
        if (e.type === "entity.too.large") {
            return { status: 413, code: "PAYLOAD_TOO_LARGE", message: "Request body too large" };
        }
        return {
            status,
            code: "REQUEST_ERROR",
            // Library messages are exposed only when the library says they're safe to expose.
            message:
                e.expose === true && typeof e.message === "string"
                    ? e.message
                    : (STATUS_CODES[status] ?? "Bad request"),
        };
    }

    // 5. Everything else is our bug. Say nothing about it.
    return INTERNAL;
}

export const notFound: RequestHandler = (_req, _res, next) => {
    // No originalUrl: it would reflect attacker-controlled input (and query strings).
    next(new AppError(404, "Route not found", "NOT_FOUND"));
};

export const errorHandler: ErrorRequestHandler = (err: unknown, req, res, next) => {
    // Response already streaming: we can't send JSON. Let Express close the socket.
    if (res.headersSent) {
        next(err);
        return;
    }

    const body = normalize(err);

    if (body.status >= 500) {
        req.log.error({ err }, "request failed"); // `err` key => pino's error serializer
    }
    if (body.status === 503) res.setHeader("Retry-After", "5");

    res.status(body.status).json({
        success: false,
        code: body.code,
        message: body.message,
        ...(body.errors ? { errors: body.errors } : {}),
        ...(body.formErrors?.length ? { formErrors: body.formErrors } : {}),
        requestId: req.id, // set by pino-http; ties a user report to a log line
    });
};
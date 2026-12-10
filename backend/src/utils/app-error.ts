import { STATUS_CODES } from "node:http";

export interface AppErrorOptions {
    /** Stable, machine-readable. The client switches on this, never on `message`. */
    code?: string;
    /** Original error, preserved for logs only. Never serialized to the client. */
    cause?: unknown;
    /** Safe-for-client extra data (e.g. field names). Must contain no secrets. */
    details?: Record<string, unknown>;
}

export class AppError extends Error {
    public readonly code: string;
    public readonly details?: Record<string, unknown>;
    /**
     * true  => expected, client-caused or business-rule failure (4xx). Don't page.
     * false => our bug or a failed dependency (5xx). Log at error level.
     */
    public readonly isOperational: boolean;

    constructor(
        public readonly statusCode: number,
        message: string,
        codeOrOptions?: string | AppErrorOptions,
    ) {
        const opts: AppErrorOptions =
            typeof codeOrOptions === "string" ? { code: codeOrOptions } : (codeOrOptions ?? {});

        super(message, { cause: opts.cause });

        // A wrong status is a programmer error: fail where it's written, not where it's handled.
        if (!Number.isInteger(statusCode) || statusCode < 400 || statusCode > 599) {
            throw new RangeError(`AppError status must be an integer 400-599, got ${statusCode}`);
        }

        this.name = new.target.name;
        this.code = opts.code ?? (STATUS_CODES[statusCode] ?? "ERROR").toUpperCase().replace(/\W+/g, "_");
        this.details = opts.details;
        this.isOperational = statusCode < 500;

        Error.captureStackTrace?.(this, new.target);
    }

    static badRequest(message: string, opts?: AppErrorOptions) {
        return new AppError(400, message, { code: "BAD_REQUEST", ...opts });
    }
    static unauthorized(message = "Authentication required", opts?: AppErrorOptions) {
        return new AppError(401, message, { code: "AUTH_REQUIRED", ...opts });
    }
    static forbidden(message = "You do not have permission to do this", opts?: AppErrorOptions) {
        return new AppError(403, message, { code: "FORBIDDEN", ...opts });
    }
    static notFound(message = "Resource not found", opts?: AppErrorOptions) {
        return new AppError(404, message, { code: "NOT_FOUND", ...opts });
    }
    static conflict(message: string, opts?: AppErrorOptions) {
        return new AppError(409, message, { code: "CONFLICT", ...opts });
    }
    static internal(message = "Something went wrong", opts?: AppErrorOptions) {
        return new AppError(500, message, { code: "INTERNAL_ERROR", ...opts });
    }
}
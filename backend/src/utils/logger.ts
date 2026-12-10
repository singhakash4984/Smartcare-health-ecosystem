import { pino, type DestinationStream, type Logger } from "pino";
import { env } from "../config/env.js";

// Redaction is a DENYLIST: it fails open for any field nobody listed. Treat it as a
// safety net, and log IDs instead of whole objects. `*` matches ONE level only, so
// nested secrets need explicit paths.
const REDACT_PATHS = [
    "req.headers.authorization",
    "req.headers.cookie",
    'req.headers["x-csrf-token"]',
    'res.headers["set-cookie"]',
    "password",
    "currentPassword",
    "newPassword",
    "accessToken",
    "refreshToken",
    "*.password",
    "*.currentPassword",
    "*.newPassword",
    "*.token",
    "*.accessToken",
    "*.refreshToken",
];

const defaultLevel =
    env.NODE_ENV === "test" ? "silent" : env.NODE_ENV === "production" ? "info" : "debug";

/**
 * Factory so tests can inject a destination and assert on real output.
 * Production: plain JSON to stdout, synchronous (pino's default). Do NOT switch to an
 * async destination or a transport without a flush-on-exit, or `process.exit` can eat
 * the last (usually most important) lines.
 */
export function buildLogger(destination?: DestinationStream): Logger {
    const useDevTransport = env.NODE_ENV === "development" && destination === undefined;

    return pino(
        {
            level: env.LOG_LEVEL ?? defaultLevel,
            redact: { paths: REDACT_PATHS, censor: "[Redacted]" },
            // The collector attaches pod/host; `service` and `env` make cross-service filtering possible.
            base: { service: "api", env: env.NODE_ENV },
            timestamp: pino.stdTimeFunctions.isoTime,
            // Labels ("info") for aggregators. Skipped in dev so pino-pretty keeps working.
            ...(!useDevTransport && {
                formatters: { level: (label: string) => ({ level: label }) },
            }),
            // Worker-thread transport: dev only, never production.
            ...(useDevTransport && { transport: { target: "pino-pretty" } }),
        },
        destination,
    );
}

export const logger = buildLogger();
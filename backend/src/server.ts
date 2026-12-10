import type { Server } from "node:http";
import { app } from "./app.js";
import { connectDB, disconnectDB } from "./config/db.js";
import { env } from "./config/env.js";
import { setDraining } from "./utils/lifecycle.js";
import { logger } from "./utils/logger.js";

let server: Server | undefined;
let shuttingDown = false;

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

async function shutdown(reason: string, exitCode = 0): Promise<void> {
    if (shuttingDown) return; // double Ctrl+C, signal storms
    shuttingDown = true;
    setDraining(true); // /health/ready now returns 503
    logger.info({ reason, exitCode }, "shutdown started");

    // Budget covers the delay, the drain AND the DB close. Must be below the orchestrator's kill deadline.
    const force = setTimeout(() => {
        logger.error({ timeoutMs: env.SHUTDOWN_TIMEOUT_MS }, "graceful shutdown timed out, forcing exit");
        server?.closeAllConnections();
        process.exit(1);
    }, env.SHUTDOWN_TIMEOUT_MS);
    force.unref();

    try {
        // Let the load balancer notice the failing readiness probe before we stop accepting.
        if (env.SHUTDOWN_DELAY_MS > 0) await sleep(env.SHUTDOWN_DELAY_MS);

        if (server) {
            await new Promise<void>((resolve, reject) => {
                server!.close((err) => (err ? reject(err) : resolve()));
                server!.closeIdleConnections(); // idle keep-alives would otherwise block close()
            });
            logger.info("HTTP server closed");
        }

        await disconnectDB(); // only after no request can still need it
        clearTimeout(force);
        logger.info("shutdown complete");
        process.exit(exitCode);
    } catch (err) {
        logger.error({ err }, "error during shutdown");
        process.exit(1);
    }
}

// Registered BEFORE any await, so a signal during startup isn't lost.
process.on("SIGINT", () => void shutdown("SIGINT"));
process.on("SIGTERM", () => void shutdown("SIGTERM"));

// State is undefined after these: log, drain best-effort (bounded by the timer), exit non-zero.
process.on("unhandledRejection", (err) => {
    logger.fatal({ err }, "unhandledRejection");
    void shutdown("unhandledRejection", 1);
});
process.on("uncaughtException", (err) => {
    logger.fatal({ err }, "uncaughtException");
    void shutdown("uncaughtException", 1);
});

async function main(): Promise<void> {
    await connectDB();
    if (shuttingDown) return; // a signal landed while connecting

    await new Promise<void>((resolve, reject) => {
        // Works on Express 4 and 5: don't trust the listen callback for errors.
        const s = app.listen(env.PORT);
        s.once("error", reject); // EADDRINUSE, EACCES
        s.once("listening", () => {
            s.off("error", reject);
            s.on("error", (err) => logger.error({ err }, "HTTP server error"));

            // Must exceed the upstream LB idle timeout (AWS ALB: 60s) or you get random 502s.
            s.keepAliveTimeout = 65_000;
            s.headersTimeout = 66_000; // must be greater than keepAliveTimeout

            server = s;
            logger.info({ port: env.PORT }, "API listening");
            resolve();
        });
    });
}

main().catch((err) => {
    logger.fatal({ err }, "startup failed");
    process.exit(1);
});
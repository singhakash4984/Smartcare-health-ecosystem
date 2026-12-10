import mongoose from "mongoose";
import { logger } from "../utils/logger.js";
import { env } from "./env.js";

let listenersAttached = false;

function attachListeners(): void {
    if (listenersAttached) return;
    listenersAttached = true;

    const c = mongoose.connection;
    c.on("error", (err) => logger.error({ err }, "MongoDB connection error"));
    c.on("disconnected", () => logger.warn("MongoDB disconnected"));
    c.on("reconnected", () => logger.info("MongoDB reconnected"));
}

/** Host and db name only. The URI contains credentials, so never log it. */
function describeTarget(): { host: string; db: string } {
    const { host, name } = mongoose.connection;
    return { host, db: name };
}

export async function connectDB(): Promise<void> {
    if (mongoose.connection.readyState === 1) return; // already connected

    attachListeners();

    // Never rely on a global default for this: production indexes are a migration, not a boot side effect.
    mongoose.set("autoIndex", env.NODE_ENV !== "production");

    await mongoose.connect(env.MONGODB_URI, {
        serverSelectionTimeoutMS: 5_000, // fail fast at boot
        connectTimeoutMS: 5_000,         // initial TCP connect
        socketTimeoutMS: 30_000,         // hung query => error, not an eternal stall
        maxPoolSize: env.MONGO_MAX_POOL_SIZE, // pods x this must stay well below the cluster connection limit
        minPoolSize: 2,                  // avoid a cold-pool spike on the first requests
    });

    logger.info(describeTarget(), "MongoDB connected");
}

export async function disconnectDB(): Promise<void> {
    if (mongoose.connection.readyState === 0) return; // already disconnected
    await mongoose.disconnect();
}

/** For /health/ready. 1 = connected. */
export function isDbReady(): boolean {
    return mongoose.connection.readyState === 1;
}
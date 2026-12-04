import mongoose from "mongoose";
import { logger } from "../utils/logger.js";
import { env } from "./env.js";

export async function connectDB(): Promise<void> {
    await mongoose.connect(env.MONGODB_URI, { serverSelectionTimeoutMS: 10_000});
    logger.info("MongoDB connected");
}
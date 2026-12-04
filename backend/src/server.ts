import mongoose from "mongoose";
import { app } from "./app.js";
import { connectDB } from "./config/db.js";
import { env } from "./config/env.js";
import { logger } from "./utils/logger.js";

try {
  await connectDB();
} catch (err) {
  logger.fatal(err, "MongoDB connection failed");
  process.exit(1);
}

const server = app.listen(env.PORT, (error) => {
  if (error) {
    logger.fatal(error, "Server failed to start");
    process.exit(1);
  }
  logger.info(`API running on http://localhost:${env.PORT}`);
});

function shutdown(signal: string) {
  logger.info(`${signal} received, shutting down`);
  server.close(async () => {
    await mongoose.disconnect();
    process.exit(0);
  });
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
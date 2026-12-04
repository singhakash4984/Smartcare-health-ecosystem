import cookieParser from "cookie-parser";
import cors from "cors";
import express from "express";
import { rateLimit } from "express-rate-limit";
import helmet from "helmet";
import { pinoHttp } from "pino-http";
import { env } from "./config/env.js";
import { errorHandler, notFound } from "./middlewares/error.js";
import { healthRouter } from "./modules/health/health.routes.js";
import { logger } from "./utils/logger.js";

export const app = express();

app.use(pinoHttp({ logger }));
app.use(helmet());
app.use(cors({ origin: env.CLIENT_URL, credentials: true }));
app.use(rateLimit({ windowMs: 15 * 60 * 1000, limit: 300 }));
app.use(express.json({ limit: "100kb" }));
app.use(cookieParser());

app.use("/api/v1/health", healthRouter);

app.use(notFound);
app.use(errorHandler);
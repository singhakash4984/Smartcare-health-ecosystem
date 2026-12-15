// src/app.ts
import { randomUUID } from "node:crypto";
import cookieParser from "cookie-parser";
import cors from "cors";
import express from "express";
import helmet from "helmet";
import { pinoHttp } from "pino-http";
import { env } from "./config/env.js";
import { errorHandler, notFound } from "./middlewares/error.js";
import { authRouter } from "./modules/auth/auth.routes.js";
import { doctorRouter } from "./modules/doctors/doctor.routes.js";
import { healthRouter } from "./modules/health/health.routes.js";
import { userRouter } from "./modules/users/user.routes.js";
import { isDraining } from "./utils/lifecycle.js";
import { logger } from "./utils/logger.js";
import { limiter } from "./utils/rate-limit.js";
import { appointmentRouter } from "./modules/appointments/appointment.routes.js";
import { csrfGuard } from "./middlewares/csrf.js";
import { patientRouter } from "./modules/patients/patient.routes.js";
import { consultationRouter } from "./modules/consultation/consultation.routes.js";
import { billingRouter } from "./modules/billing/billing.routes.js";
import { auditRouter } from "./modules/audit/audit.routes.js";
import { pharmacyRouter } from "./modules/pharmacy/pharmacy.routes.js";
import { adminRouter } from "./modules/admin/admin.routes.js";
import { labRouter } from "./modules/lab/lab.routes.js";
import { notificationRouter } from "./modules/notification/notification.routes.js";

export const app = express();

// Hop count, never `true` (client-controlled X-Forwarded-For => spoofable limiter).
app.set("trust proxy", env.TRUST_PROXY_HOPS);

const SAFE_REQUEST_ID = /^[\w-]{1,64}$/; // no newlines, spaces or control characters

app.use(
    pinoHttp({
        logger,
        genReqId: (req, res) => {
            const incoming = req.headers["x-request-id"];
            const id =
                typeof incoming === "string" && SAFE_REQUEST_ID.test(incoming) ? incoming : randomUUID();
            res.setHeader("X-Request-Id", id);
            return id;
        },
        autoLogging: { ignore: (req) => req.url?.startsWith("/api/v1/health") ?? false },
        serializers: {
            req: (req) => ({ id: req.id, method: req.method, url: req.url?.split("?")[0] }), // no query strings
            res: (res) => ({ statusCode: res.statusCode }),
        },
    }),
);

// Health first: never rate-limited, never CORS-blocked. /ready must return 503 when draining.
app.use("/api/v1/health", healthRouter);

app.use((_req, res, next) => {
    if (isDraining()) res.setHeader("Connection", "close");
    res.setHeader("Cache-Control", "no-store"); // authenticated JSON must not be cached by shared proxies
    next();
});

app.use(helmet());
app.use(
    cors({
        origin: env.CLIENT_URL, // validated single origin in env.ts
        credentials: true,
        methods: ["GET", "POST", "PUT", "PATCH", "DELETE"],
        maxAge: 600,
    }),
);

// Global budget only. Login, register and refresh limits live in auth.routes.ts.
// In-memory store: real limit = replicas x 300. Swap to a Redis store before scaling out.
app.use(limiter({ windowMs: 15 * 60 * 1000, limit: 300 }));

app.use(express.json({ limit: "100kb" }));
app.use(cookieParser());

app.use(csrfGuard) ;

app.use("/api/v1/auth", authRouter);
app.use("/api/v1/doctors", doctorRouter);
app.use("/api/v1/users", userRouter);
app.use("/api/v1/appointments", appointmentRouter);
app.use("/api/v1/patients",patientRouter) ;
app.use("/api/v1/consultations", consultationRouter);
app.use("/api/v1/invoices", billingRouter);
app.use("/api/v1/audit", auditRouter);
app.use("/api/v1/pharmacy", pharmacyRouter);
app.use("/api/v1/lab", labRouter);
app.use("/api/v1/admin", adminRouter);
app.use("/api/v1/notifications", notificationRouter);
app.use(notFound);
app.use(errorHandler);
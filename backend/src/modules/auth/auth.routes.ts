import { Router } from "express";
import { rateLimit, type Options } from "express-rate-limit";
import { authenticate } from "../../middlewares/auth.js";
import { AppError } from "../../utils/app-error.js";
import { login, logout, me, refresh, register } from "./auth.controller.js";

export const authRouter = Router();

// Errors go through errorHandler so the body has `code` and `requestId` like every other error.
const limiter = (opts: Partial<Options>) =>
    rateLimit({
        standardHeaders: "draft-7", // sends Retry-After
        legacyHeaders: false,
        handler: (_req, _res, next) =>
            next(new AppError(429, "Too many attempts, try again later", { code: "RATE_LIMITED" })),
        ...opts,
    });

const windowMs = 15 * 60 * 1000;

const loginByIp = limiter({ windowMs, limit: 10, skipSuccessfulRequests: true });
// Per ACCOUNT: spreads across a botnet's IPs. Trade-off: an attacker can lock a victim
// out for a window (question 4). A high limit plus alerting is the usual compromise.
const loginByAccount = limiter({
    windowMs,
    limit: 20,
    skipSuccessfulRequests: true,
    keyGenerator: (req) =>
        `acct:${typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "none"}`,
});
const registerLimiter = limiter({ windowMs: 60 * 60 * 1000, limit: 5 });
const refreshLimiter = limiter({ windowMs: 60_000, limit: 30 });

authRouter.post("/register", registerLimiter, register);
authRouter.post("/login", loginByIp, loginByAccount, login);
authRouter.post("/refresh", refreshLimiter, refresh);
authRouter.post("/logout", logout);
authRouter.get("/me", authenticate, me);
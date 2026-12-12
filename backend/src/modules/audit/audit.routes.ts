import { Router } from "express";
import { authenticate } from "../../middlewares/auth.js";
import { authorize } from "../../middlewares/authorize.js";
import { limiter } from "../../utils/rate-limit.js";
import { listAll, listMine } from "./audit.controller.js";

export const auditRouter = Router();

const readLimiter = limiter({
    windowMs: 60_000,
    limit: 30,
    keyGenerator: (req) => `audit-read:${req.user?.id ?? "anon"}`,
    validate: { keyGeneratorIpFallback: false },
});

auditRouter.use(authenticate); // default-deny for everything below

// Read-only by design: there is no POST, PATCH or DELETE for the audit log, anywhere.
auditRouter.get("/mine", authorize("patient"), readLimiter, listMine);
auditRouter.get("/", authorize("admin"), readLimiter, listAll);
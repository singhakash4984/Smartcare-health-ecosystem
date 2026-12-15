import { Router } from "express";
import { authenticate } from "../../middlewares/auth.js";
import { authorize } from "../../middlewares/authorize.js";
import { limiter } from "../../utils/rate-limit.js";
import { setRole, setStatus, stats } from "./admin.controller.js";

export const adminRouter = Router();

const perUser = (name: string, limit: number) =>
    limiter({
        windowMs: 60_000,
        limit,
        keyGenerator: (req) => `${name}:${req.user?.id ?? "anon"}`,
        validate: { keyGeneratorIpFallback: false },
    });

// Default-deny: authentication AND the admin role for everything in this router.
adminRouter.use(authenticate, authorize("admin"));

adminRouter.get("/stats", perUser("admin-read", 30), stats);
adminRouter.patch("/users/:id/status", perUser("admin-write", 20), setStatus);
adminRouter.patch("/users/:id/role", perUser("admin-write", 20), setRole);
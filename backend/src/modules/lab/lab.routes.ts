import { Router } from "express";
import { authenticate } from "../../middlewares/auth.js";
import { authorize } from "../../middlewares/authorize.js";
import { limiter } from "../../utils/rate-limit.js";
import {
    collectSample,
    createOrder,
    getOrder,
    listMine,
    listQueue,
    recordResults,
} from "./lab.controller.js";

export const labRouter = Router();

const perUser = (name: string, limit: number) =>
    limiter({
        windowMs: 60_000,
        limit,
        keyGenerator: (req) => `${name}:${req.user?.id ?? "anon"}`,
        validate: { keyGeneratorIpFallback: false },
    });
const readLimiter = perUser("lab-read", 60);
const writeLimiter = perUser("lab-write", 30);

labRouter.use(authenticate); // default-deny for everything below

labRouter.post("/orders", authorize("doctor"), writeLimiter, createOrder);

// Static paths BEFORE "/:id", or "mine" and "queue" would be parsed as ids.
labRouter.get("/orders/mine", authorize("patient", "doctor"), readLimiter, listMine);
labRouter.get("/orders/queue", authorize("lab"), readLimiter, listQueue);
labRouter.get("/orders/:id", authorize("patient", "doctor", "lab"), readLimiter, getOrder);

labRouter.post("/orders/:id/collect", authorize("lab"), writeLimiter, collectSample);
labRouter.post("/orders/:id/results", authorize("lab"), writeLimiter, recordResults);
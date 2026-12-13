import { Router } from "express";
import { authenticate } from "../../middlewares/auth.js";
import { authorize } from "../../middlewares/authorize.js";
import { limiter } from "../../utils/rate-limit.js";
import {
    createInvoice,
    getInvoice,
    getReceipt,
    getSummary,
    listForPatient,
    listMine,
    listPayments,
    recordPayment,
} from "./billing.controller.js";

export const billingRouter = Router();

// Per USER: financial reads are audited, and this throttles record browsing.
const readLimiter = limiter({
    windowMs: 60_000,
    limit: 60,
    keyGenerator: (req) => `billing-read:${req.user?.id ?? "anon"}`,
    validate: { keyGeneratorIpFallback: false },
});
const writeLimiter = limiter({
    windowMs: 60_000,
    limit: 30,
    keyGenerator: (req) => `billing-write:${req.user?.id ?? "anon"}`,
    validate: { keyGeneratorIpFallback: false },
});

billingRouter.use(authenticate); // default-deny for everything below

billingRouter.post("/", authorize("receptionist", "admin"), writeLimiter, createInvoice);

// Static paths BEFORE "/:id", or "mine" and "patient" would be parsed as ids.
billingRouter.get("/mine", authorize("patient"), readLimiter, listMine);
billingRouter.get("/summary", authorize("admin"), readLimiter, getSummary);
billingRouter.get("/patient/:patientId", authorize("receptionist", "admin"), readLimiter, listForPatient);
billingRouter.get("/:id", authorize("patient", "receptionist", "admin"), readLimiter, getInvoice);
billingRouter.get("/:id/payments", authorize("patient", "receptionist", "admin"), readLimiter, listPayments);
billingRouter.post("/:id/payments", authorize("receptionist", "admin"), writeLimiter, recordPayment);
billingRouter.get(
    "/:id/payments/:paymentId/receipt",
    authorize("patient", "receptionist", "admin"),
    readLimiter,
    getReceipt,
);
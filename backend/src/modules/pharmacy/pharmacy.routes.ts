import { Router } from "express";
import { authenticate } from "../../middlewares/auth.js";
import { authorize } from "../../middlewares/authorize.js";
import { limiter } from "../../utils/rate-limit.js";
import { createMedicine, dispense, getPrescription, listMedicines, restock } from "./pharmacy.controller.js";

export const pharmacyRouter = Router();

const perUser = (name: string, limit: number) =>
    limiter({
        windowMs: 60_000,
        limit,
        keyGenerator: (req) => `${name}:${req.user?.id ?? "anon"}`,
        validate: { keyGeneratorIpFallback: false },
    });
const readLimiter = perUser("pharmacy-read", 60);
const writeLimiter = perUser("pharmacy-write", 30);

pharmacyRouter.use(authenticate); // default-deny for everything below

pharmacyRouter.post("/medicines", authorize("pharmacist", "admin"), writeLimiter, createMedicine);
pharmacyRouter.get("/medicines", authorize("pharmacist", "admin", "doctor"), readLimiter, listMedicines);
pharmacyRouter.post("/medicines/:id/restock", authorize("pharmacist", "admin"), writeLimiter, restock);

pharmacyRouter.get("/prescriptions/:consultationId", authorize("pharmacist"), readLimiter, getPrescription);
pharmacyRouter.post(
    "/prescriptions/:consultationId/items/:itemIndex/dispense",
    authorize("pharmacist"),
    writeLimiter,
    dispense,
);
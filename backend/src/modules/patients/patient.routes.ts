import { Router } from "express";
import { authenticate } from "../../middlewares/auth.js";
import { authorize } from "../../middlewares/authorize.js";
import { limiter } from "../../utils/rate-limit.js";
import { getMe, getPatient, putMe } from "./patient.controller.js";

export const patientRouter = Router();

// Per USER. Throttles staff "browsing" of records: every read is also audited.
const lookupLimiter = limiter({
    windowMs: 60_000,
    limit: 60,
    keyGenerator: (req) => `patient-read:${req.user?.id ?? "anon"}`,
    validate: { keyGeneratorIpFallback: false },
});

patientRouter.use(authenticate); // default-deny for everything below

// "/me" MUST come before "/:userId", or "me" is parsed as an id and fails validation.
patientRouter.get("/me", authorize("patient"), getMe);
patientRouter.put("/me", authorize("patient"), putMe);

// The role gate says WHAT KIND of user; resolveAccess (in the service) says WHICH patient.
patientRouter.get("/:userId", authorize("doctor", "receptionist", "admin"), lookupLimiter, getPatient);
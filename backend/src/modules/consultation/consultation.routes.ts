import { Router } from "express";
import { authenticate } from "../../middlewares/auth.js";
import { authorize } from "../../middlewares/authorize.js";
import { limiter } from "../../utils/rate-limit.js";
import { create, getOne, listForPatient, listMine } from "./consultation.controller.js";

export const consultationRouter = Router();

// Per USER: clinical reads are audited, and this throttles record "browsing".
const readLimiter = limiter({
    windowMs: 60_000,
    limit: 60,
    keyGenerator: (req) => `consult-read:${req.user?.id ?? "anon"}`,
    validate: { keyGeneratorIpFallback: false },
});

consultationRouter.use(authenticate); // default-deny for everything below

consultationRouter.post("/", authorize("doctor"), create);

// Static paths BEFORE "/:id", or "mine" and "patient" would be parsed as ids.
consultationRouter.get("/mine", authorize("patient"), readLimiter, listMine);
consultationRouter.get("/patient/:patientId", authorize("doctor"), readLimiter, listForPatient);
consultationRouter.get("/:id", authorize("patient", "doctor"), readLimiter, getOne);
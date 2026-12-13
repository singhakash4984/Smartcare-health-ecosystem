import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { authenticate } from "../../middlewares/auth.js";
import { authorize } from "../../middlewares/authorize.js";
import { selfOrAdmin } from "../../middlewares/ownership.js";
import { validate } from "../../middlewares/validate.js";
import { limiter } from "../../utils/rate-limit.js";
import { getDashboard } from "./dashboard.controller.js";
import { getDoctor, listDoctors, upsertProfile } from "./doctor.controller.js";
import {
    doctorParamsSchema,
    listDoctorsQuerySchema,
    upsertProfileSchema,
} from "./doctor.schema.js";
import { getSchedule, putSchedule } from "./schedule.controller.js";
import { upsertScheduleSchema } from "./schedule.schema.js";
import { getSlots } from "./slot.controller.js";
import { slotsQuerySchema } from "./slot.schema.js";

export const doctorRouter = Router();

// Slot computation is the expensive read: its own, tighter budget.
const slotsLimiter = rateLimit({
    windowMs: 60_000,
    limit: 30,
    standardHeaders: "draft-7",
    legacyHeaders: false,
});

doctorRouter.use(authenticate); // default-deny for everything below

// "/me/dashboard" MUST come before "/:userId", or "me" is parsed as an id and fails validation.
// Polled by the doctor's screen, so it gets its own per-user budget.
const dashboardLimiter = limiter({
    windowMs: 60_000,
    limit: 30,
    keyGenerator: (req) => `doctor-dashboard:${req.user?.id ?? "anon"}`,
    validate: { keyGeneratorIpFallback: false },
});
doctorRouter.get("/me/dashboard", authorize("doctor"), dashboardLimiter, getDashboard);

const params = validate({ params: doctorParamsSchema });

doctorRouter.get("/", validate({ query: listDoctorsQuerySchema }), listDoctors);
doctorRouter.get("/:userId", params, getDoctor);
doctorRouter.put(
    "/:userId/profile",
    authorize("admin"),
    validate({ params: doctorParamsSchema, body: upsertProfileSchema }),
    upsertProfile,
);

doctorRouter.get("/:userId/schedule", params, getSchedule);
doctorRouter.put(
    "/:userId/schedule",
    authorize("admin", "doctor"), // may this KIND of user call this?
    validate({ params: doctorParamsSchema, body: upsertScheduleSchema }), // validate before ownership
    selfOrAdmin, // may they touch THIS record?
    putSchedule,
);

doctorRouter.get(
    "/:userId/slots",
    slotsLimiter,
    validate({ params: doctorParamsSchema, query: slotsQuerySchema }),
    getSlots,
);
import { Router } from "express";
import { authenticate } from "../../middlewares/auth.js";
import { authorize } from "../../middlewares/authorize.js";
import { validate } from "../../middlewares/validate.js";
import { limiter } from "../../utils/rate-limit.js";
import { book, cancel, listMine } from "./appointment.controller.js";
import {
    appointmentParamsSchema,
    bookAppointmentSchema,
    listMyAppointmentsQuerySchema,
} from "./appointment.schema.js";

export const appointmentRouter = Router();

// Per USER, not per IP: one clinic network (many patients behind one IP) must not share a budget.
// Runs after authenticate, so req.user is set. Stops slot-hoarding scripts.
const bookingLimiter = limiter({
    windowMs: 10 * 60 * 1000,
    limit: 10,
    keyGenerator: (req) => `book:${req.user?.id ?? "anon"}`,
    validate: { keyGeneratorIpFallback: false },
});

appointmentRouter.use(authenticate); // default-deny for everything below

appointmentRouter.post(
    "/",
    authorize("patient"),
    bookingLimiter,
    validate({ body: bookAppointmentSchema }),
    book,
);

appointmentRouter.get("/my", authorize("patient", "doctor"), validate({ query: listMyAppointmentsQuerySchema }), listMine);

appointmentRouter.patch(
    "/:id/cancel",
    authorize("patient", "doctor", "admin"),
    validate({ params: appointmentParamsSchema }),
    cancel,
);
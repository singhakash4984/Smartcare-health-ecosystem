import { Router } from "express";
import { authenticate } from "../../middlewares/auth.js";
import { authorize } from "../../middlewares/authorize.js";
import { limiter } from "../../utils/rate-limit.js";
import { book, cancel, listMine, reschedule } from "./appointment.controller.js";

export const appointmentRouter = Router();

// Per USER, not per IP: many patients behind one clinic IP must not share a budget.
// Mounted after authenticate, so req.user is set. In-memory store: real limit = pods x 10.
const bookingLimiter = limiter({
    windowMs: 10 * 60 * 1000,
    limit: 10,
    keyGenerator: (req) => `book:${req.user?.id ?? "anon"}`,
    validate: { keyGeneratorIpFallback: false },
});

appointmentRouter.use(authenticate); // default-deny for everything below

// Controllers parse params, body and query themselves: no validate() here, or every request parses twice.
appointmentRouter.post("/", authorize("patient"), bookingLimiter, book);
appointmentRouter.get("/my", authorize("patient", "doctor"), listMine);
appointmentRouter.patch("/:id/cancel", authorize("patient", "doctor", "admin"), cancel);
// Shares the booking budget: a move claims a slot exactly like a booking does.
appointmentRouter.post("/:id/reschedule", authorize("patient"), bookingLimiter, reschedule);
import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { authenticate } from "../../middlewares/auth.js";
import { login, me, register } from "./auth.controller.js";

export const authRouter = Router();

const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    skipSuccessfulRequests: true,
    message: { success: false, message: "Too many login attempts, try again later" },
});

authRouter.post("/register", register);
authRouter.post("/login", loginLimiter, login);
authRouter.get("/me", authenticate, me);
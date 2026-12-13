import { Router } from "express";
import { authenticate } from "../../middlewares/auth.js";
import { limiter } from "../../utils/rate-limit.js";
import { list, read, readAll } from "./notification.controller.js";

export const notificationRouter = Router();

const perUser = (name: string, limit: number) =>
    limiter({
        windowMs: 60_000,
        limit,
        keyGenerator: (req) => `${name}:${req.user?.id ?? "anon"}`,
        validate: { keyGeneratorIpFallback: false },
    });

notificationRouter.use(authenticate); // every role may read its own: the query scope is the policy

notificationRouter.get("/", perUser("notif-read", 120), list); // polled by the UI badge
// Static path BEFORE "/:id", or "read-all" would be parsed as an id.
notificationRouter.post("/read-all", perUser("notif-write", 30), readAll);
notificationRouter.post("/:id/read", perUser("notif-write", 60), read);
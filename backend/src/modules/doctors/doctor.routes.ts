import { Router } from "express";
import { authenticate } from "../../middlewares/auth.js";
import { authorize } from "../../middlewares/authorize.js";
import { getOne, list, upsertProfile } from "./doctor.controller.js";

export const doctorRouter = Router();

doctorRouter.use(authenticate);

doctorRouter.get("/", list);
doctorRouter.get("/:userId", getOne);
doctorRouter.put("/:userId/profile", authorize("admin"), upsertProfile);
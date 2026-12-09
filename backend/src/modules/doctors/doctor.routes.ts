import { Router } from "express";
import { authenticate } from "../../middlewares/auth.js";
import { authorize } from "../../middlewares/authorize.js";
import { getOne, list, upsertProfile } from "./doctor.controller.js";
import { getOneScedule, putSchedule } from "./schedule.controller.js";
import { getSlots } from "./slot.controller.js";


export const doctorRouter = Router();

doctorRouter.use(authenticate);

doctorRouter.get("/", list);
doctorRouter.get("/:userId", getOne);
doctorRouter.put("/:userId/profile", authorize("admin"), upsertProfile);

doctorRouter.get("/:userId/schedule", getOneScedule);
doctorRouter.put("/:userId/schedule", authorize("admin", "doctor"), putSchedule);

doctorRouter.get("/:userId/slots", getSlots);
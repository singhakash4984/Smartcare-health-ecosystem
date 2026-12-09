import type { RequestHandler } from "express";
import { AppError } from "../../utils/app-error.js";
import { doctorParamsSchema } from "./doctor.schema.js";
import { upsertScheduleSchema } from "./schedule.schema.js";
import { getSchedule, upsertSchedule } from "./schedule.service.js"
import { success } from "zod";

export const putSchedule: RequestHandler = async (req, res) => {
    const { userId } = doctorParamsSchema.parse(req.params);
    const user = req.user!;

    if (user.role === "doctor" && user.id !== userId) {
        throw new AppError(403, "You can edit only your own schedule");
    }

    const input = upsertScheduleSchema.parse(req.body);
    const schedule = await upsertSchedule(userId, input);
    res.json({ success: true, data: schedule });
};

export const getOneScedule: RequestHandler = async (req, res) => {
    const { userId } = doctorParamsSchema.parse(req.params);
    const schedule = await getSchedule(userId);
    res.json({ success: true, data: schedule });
};
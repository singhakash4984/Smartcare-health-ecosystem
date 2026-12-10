import type { RequestHandler } from "express";
import { AppError } from "../../utils/app-error.js";
import { doctorParamsSchema } from "./doctor.schema.js";
import { upsertScheduleSchema } from "./schedule.schema.js";
import * as service from "./schedule.service.js";

export const putSchedule: RequestHandler = async (req, res) => {
    const actor = req.user;
    if (!actor) throw new Error("putSchedule ran before authenticate(); fix route order");

    const { userId } = doctorParamsSchema.parse(req.params);

    // Fail closed: only admins may touch other people's schedules, whatever roles exist later.
    if (actor.role !== "admin" && actor.id !== userId) {
        req.log.warn({ actorId: actor.id, target: userId }, "schedule edit denied");
        throw AppError.forbidden("You can edit only your own schedule");
    }

    const input = upsertScheduleSchema.parse(req.body);
    res.json({ success: true, data: await service.upsertSchedule(userId, input) });
};

export const getSchedule: RequestHandler = async (req, res) => {
    const { userId } = doctorParamsSchema.parse(req.params);
    res.json({ success: true, data: await service.getSchedule(userId) });
};
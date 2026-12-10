import type { RequestHandler } from "express";
import { doctorParamsSchema } from "./doctor.schema.js";
import { slotsQuerySchema } from "./slot.schema.js";
import * as service from "./slot.service.js";

export const getSlots: RequestHandler = async (req, res) => {
    const { userId } = doctorParamsSchema.parse(req.params);
    const { date } = slotsQuerySchema.parse(req.query);
    res.json({ success: true, data: await service.getFreeSlots(userId, date) });
};

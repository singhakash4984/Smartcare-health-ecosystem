import type { Request, RequestHandler } from "express";
import { patientParamsSchema, upsertPatientProfileSchema } from "./patient.schema.js";
import * as service from "./patient.service.js";

function actorOf(req: Request) {
    const actor = req.user;
    if (!actor) throw new Error("patient handler ran before authenticate(); fix route order");
    return actor;
}

export const getMe: RequestHandler = async (req, res) => {
    const actor = actorOf(req);
    res.json({ success: true, data: await service.getPatient(actor, actor.id, req.id as string) });
};

export const putMe: RequestHandler = async (req, res) => {
    const actor = actorOf(req);
    const input = upsertPatientProfileSchema.parse(req.body);
    // ids only in logs: the body holds health details
    res.json({ success: true, data: await service.upsertMyProfile(actor, input, req.id as string) });
};

export const getPatient: RequestHandler = async (req, res) => {
    const actor = actorOf(req);
    const { userId } = patientParamsSchema.parse(req.params);
    res.json({ success: true, data: await service.getPatient(actor, userId, req.id as string) });
};
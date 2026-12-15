import type { Request, RequestHandler } from "express";
import {
    consultationParamsSchema,
    createConsultationSchema,
    listConsultationsQuerySchema,
    patientParamsSchema,
} from "./consultation.schema.js";
import * as service from "./consultation.service.js";

function actorOf(req: Request) {
    const actor = req.user;
    if (!actor) throw new Error("consultation handler ran before authenticate(); fix route order");
    return actor;
}

export const create: RequestHandler = async (req, res) => {
    const actor = actorOf(req);
    const input = createConsultationSchema.parse(req.body);
    const consultation = await service.createConsultation(actor, input, req.id as string);

    // ids only: diagnosis, notes and prescriptions are health data and stay out of logs
    req.log.info(
        { userId: actor.id, consultationId: consultation.id, appointmentId: consultation.appointmentId },
        "consultation created",
    );
    res.status(201).json({ success: true, data: consultation });
};

export const getOne: RequestHandler = async (req, res) => {
    const actor = actorOf(req);
    const { id } = consultationParamsSchema.parse(req.params);
    res.json({ success: true, data: await service.getConsultation(actor, id, req.id as string) });
};

export const listMine: RequestHandler = async (req, res) => {
    const actor = actorOf(req);
    const query = listConsultationsQuerySchema.parse(req.query);
    res.json({ success: true, data: await service.listConsultations(actor, actor.id, query, req.id as string) });
};

export const listForPatient: RequestHandler = async (req, res) => {
    const actor = actorOf(req);
    const { patientId } = patientParamsSchema.parse(req.params);
    const query = listConsultationsQuerySchema.parse(req.query);
    res.json({ success: true, data: await service.listConsultations(actor, patientId, query, req.id as string) });
};
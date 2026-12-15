import type { Request, RequestHandler } from "express";
import {
    consultationParamsSchema,
    createMedicineSchema,
    dispenseParamsSchema,
    dispenseSchema,
    listMedicinesQuerySchema,
    medicineParamsSchema,
    restockSchema,
} from "./pharmacy.schema.js";
import * as service from "./pharmacy.service.js";

function actorOf(req: Request) {
    const actor = req.user;
    if (!actor) throw new Error("pharmacy handler ran before authenticate(); fix route order");
    return actor;
}

export const createMedicine: RequestHandler = async (req, res) => {
    const actor = actorOf(req);
    const input = createMedicineSchema.parse(req.body);
    const medicine = await service.createMedicine(actor, input);
    req.log.info({ userId: actor.id, medicineId: medicine.id }, "medicine created");
    res.status(201).json({ success: true, data: medicine });
};

export const listMedicines: RequestHandler = async (req, res) => {
    const actor = actorOf(req);
    const query = listMedicinesQuerySchema.parse(req.query);
    res.json({ success: true, data: await service.listMedicines(actor, query) });
};

export const restock: RequestHandler = async (req, res) => {
    const actor = actorOf(req);
    const { id } = medicineParamsSchema.parse(req.params);
    const { quantity } = restockSchema.parse(req.body);
    const medicine = await service.restock(actor, id, quantity);
    req.log.info({ userId: actor.id, medicineId: id, quantity }, "medicine restocked");
    res.json({ success: true, data: medicine });
};

export const getPrescription: RequestHandler = async (req, res) => {
    const actor = actorOf(req);
    const { consultationId } = consultationParamsSchema.parse(req.params);
    res.json({ success: true, data: await service.getPrescription(actor, consultationId, req.id as string) });
};

export const dispense: RequestHandler = async (req, res) => {
    const actor = actorOf(req);
    const { consultationId, itemIndex } = dispenseParamsSchema.parse(req.params);
    const input = dispenseSchema.parse(req.body);
    const result = await service.dispense(actor, consultationId, itemIndex, input, req.id as string);
    // ids and counts only: the prescription text is health data and stays out of logs
    req.log.info(
        { userId: actor.id, dispenseId: result.id, medicineId: result.medicineId, quantity: result.quantity },
        "prescription line dispensed",
    );
    res.status(201).json({ success: true, data: result });
};
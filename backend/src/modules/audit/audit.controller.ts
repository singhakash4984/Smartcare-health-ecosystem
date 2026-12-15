import type { Request, RequestHandler } from "express";
import { adminAuditQuerySchema, myAuditQuerySchema } from "./audit.schema.js";
import * as service from "./audit.service.js";

function actorOf(req: Request) {
    const actor = req.user;
    if (!actor) throw new Error("audit handler ran before authenticate(); fix route order");
    return actor;
}

export const listMine: RequestHandler = async (req, res) => {
    const actor = actorOf(req);
    const query = myAuditQuerySchema.parse(req.query);
    res.json({ success: true, data: await service.listMyAudit(actor, query) });
};

export const listAll: RequestHandler = async (req, res) => {
    const actor = actorOf(req);
    const query = adminAuditQuerySchema.parse(req.query);
    res.json({ success: true, data: await service.listAudit(actor, query, req.id as string) });
};
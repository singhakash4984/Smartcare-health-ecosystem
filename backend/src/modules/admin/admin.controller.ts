import type { Request, RequestHandler } from "express";
import { setRoleSchema, setStatusSchema, userParamsSchema } from "./admin.schema.js";
import * as service from "./admin.service.js";

function actorOf(req: Request) {
    const actor = req.user;
    if (!actor) throw new Error("admin handler ran before authenticate(); fix route order");
    return actor;
}

export const stats: RequestHandler = async (req, res) => {
    res.json({ success: true, data: await service.getStats(actorOf(req)) });
};

export const setStatus: RequestHandler = async (req, res) => {
    const actor = actorOf(req);
    const { id } = userParamsSchema.parse(req.params);
    const input = setStatusSchema.parse(req.body);
    const user = await service.setUserStatus(actor, id, input, req.id as string);
    req.log.info({ userId: actor.id, targetId: id, isActive: input.isActive }, "user status changed");
    res.json({ success: true, data: user });
};

export const setRole: RequestHandler = async (req, res) => {
    const actor = actorOf(req);
    const { id } = userParamsSchema.parse(req.params);
    const input = setRoleSchema.parse(req.body);
    const user = await service.setUserRole(actor, id, input, req.id as string);
    req.log.info({ userId: actor.id, targetId: id, role: input.role }, "user role changed");
    res.json({ success: true, data: user });
};
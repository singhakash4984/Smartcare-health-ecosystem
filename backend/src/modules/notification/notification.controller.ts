import type { Request, RequestHandler } from "express";
import { listNotificationsQuerySchema, notificationParamsSchema } from "./notification.schema.js";
import * as service from "./notification.service.js";

function actorOf(req: Request) {
    const actor = req.user;
    if (!actor) throw new Error("notification handler ran before authenticate(); fix route order");
    return actor;
}

export const list: RequestHandler = async (req, res) => {
    const actor = actorOf(req);
    const query = listNotificationsQuerySchema.parse(req.query);
    res.json({ success: true, data: await service.listNotifications(actor, query) });
};

export const read: RequestHandler = async (req, res) => {
    const actor = actorOf(req);
    const { id } = notificationParamsSchema.parse(req.params);
    res.json({ success: true, data: await service.markRead(actor, id) });
};

export const readAll: RequestHandler = async (req, res) => {
    const actor = actorOf(req);
    res.json({ success: true, data: await service.markAllRead(actor) });
};
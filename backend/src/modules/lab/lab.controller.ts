import type { Request, RequestHandler } from "express";
import {
    createOrderSchema,
    mineQuerySchema,
    orderParamsSchema,
    queueQuerySchema,
    recordResultsSchema,
} from "./lab.schema.js";
import * as service from "./lab.service.js";

function actorOf(req: Request) {
    const actor = req.user;
    if (!actor) throw new Error("lab handler ran before authenticate(); fix route order");
    return actor;
}

export const createOrder: RequestHandler = async (req, res) => {
    const actor = actorOf(req);
    const input = createOrderSchema.parse(req.body);
    const order = await service.createOrder(actor, input, req.id as string);
    // ids only: test names and results are health data and stay out of logs
    req.log.info({ userId: actor.id, orderId: order.id }, "lab order created");
    res.status(201).json({ success: true, data: order });
};

export const getOrder: RequestHandler = async (req, res) => {
    const actor = actorOf(req);
    const { id } = orderParamsSchema.parse(req.params);
    res.json({ success: true, data: await service.getOrder(actor, id, req.id as string) });
};

export const listMine: RequestHandler = async (req, res) => {
    const actor = actorOf(req);
    const query = mineQuerySchema.parse(req.query);
    res.json({ success: true, data: await service.listMine(actor, query, req.id as string) });
};

export const listQueue: RequestHandler = async (req, res) => {
    const actor = actorOf(req);
    const query = queueQuerySchema.parse(req.query);
    res.json({ success: true, data: await service.listQueue(actor, query, req.id as string) });
};

export const collectSample: RequestHandler = async (req, res) => {
    const actor = actorOf(req);
    const { id } = orderParamsSchema.parse(req.params);
    const order = await service.collectSample(actor, id);
    req.log.info({ userId: actor.id, orderId: id }, "lab sample collected");
    res.json({ success: true, data: order });
};

export const recordResults: RequestHandler = async (req, res) => {
    const actor = actorOf(req);
    const { id } = orderParamsSchema.parse(req.params);
    const input = recordResultsSchema.parse(req.body);
    const order = await service.recordResults(actor, id, input, req.id as string);
    req.log.info({ userId: actor.id, orderId: id }, "lab results recorded");
    res.json({ success: true, data: order });
};
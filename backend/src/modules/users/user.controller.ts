import type { RequestHandler } from "express";
import { createUserSchema, listUsersQuerySchema } from "./user.schema.js";
import * as service from "./user.service.js";

export const create: RequestHandler = async (req, res) => {
    const actor = req.user;
    if (!actor) throw new Error("create ran before authenticate(); fix route order");

    const input = createUserSchema.parse(req.body);
    const user = await service.createUser(input);

    // Audit trail: who created which account. Never log the password.
    req.log.info(
        { actorId: actor.id, createdUserId: user.id, role: user.role },
        "staff account created",
    );
    res.status(201).json({ success: true, data: user });
};

export const list: RequestHandler = async (req, res) => {
    const query = listUsersQuerySchema.parse(req.query);
    res.json({ success: true, data: await service.listUsers(query) });
};
import type { RequestHandler } from "express";
import { createUserSchema, listUsersQuerySchema } from "./user.schema.js";
import { createUser, listUsers } from "./user.service.js";

export const create: RequestHandler = async (req, res) => {
    const input = createUserSchema.parse(req.body);
    const user = await createUser(input);
    res.status(201).json({ success: true, data: user });
};

export const list : RequestHandler = async (req, res) => {
    const query = listUsersQuerySchema.parse(req.query);
    const result = await listUsers(query);
    res.json({ success: true, data: result });
};
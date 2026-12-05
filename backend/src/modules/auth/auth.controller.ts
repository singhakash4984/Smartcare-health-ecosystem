import type { RequestHandler } from "express";
import { registerSchema } from "./auth.schema.js";
import { registerPatient } from "./auth.service.js";

export const register: RequestHandler = async (req, res) => {
    const input = registerSchema.parse(req.body);
    const user = await registerPatient(input);
    res.status(201).json({ success: true, data: user });
};
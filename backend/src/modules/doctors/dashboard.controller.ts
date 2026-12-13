import type { RequestHandler } from "express";
import * as service from "./dashboard.service.js";

export const getDashboard: RequestHandler = async (req, res) => {
    const actor = req.user;
    if (!actor) throw new Error("getDashboard ran before authenticate(); fix route order");

    // No params, body or query: the doctor is always the logged-in user.
    res.json({ success: true, data: await service.getDoctorDashboard(actor) });
};
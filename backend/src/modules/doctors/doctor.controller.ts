import type { RequestHandler } from "express";
import { doctorParamsSchema, listDoctorsQuerySchema, upsertProfileSchema } from "./doctor.schema.js";
import {getDoctor, listDoctors, upsertDoctorProfile } from "./doctor.service.js";

export const upsertProfile: RequestHandler = async (req, res) => {
    const { userId } = doctorParamsSchema.parse(req.params);
    const input = upsertProfileSchema.parse(req.body);
    const doctor = await upsertDoctorProfile(userId, input);
    res.json({ success: true, data: doctor });
};

export const getOne: RequestHandler = async (req, res) => {
    const { userId } = doctorParamsSchema.parse(req.params);
    const doctor = await getDoctor(userId);
    res.json({ success: true, data: doctor });
};

export const list : RequestHandler = async (req, res) => {
    const query = listDoctorsQuerySchema.parse(req.query);
    const result = await listDoctors(query);
    res.json({ success: true, data:  result });
};
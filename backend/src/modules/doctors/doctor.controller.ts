import type { RequestHandler } from "express";
import { doctorParamsSchema, listDoctorsQuerySchema, upsertProfileSchema } from "./doctor.schema.js";
import * as service from "./doctor.service.js"; // namespace import: no name collisions

// Names match doctor.routes.ts. Parsing happens HERE: raw req.* never reaches the service.
export const upsertProfile: RequestHandler = async (req, res) => {
    const { userId } = doctorParamsSchema.parse(req.params);
    const input = upsertProfileSchema.parse(req.body);
    const { doctor, created } = await service.upsertDoctorProfile(userId, input);
    res.status(created ? 201 : 200).json({ success: true, data: doctor });
};

export const getDoctor: RequestHandler = async (req, res) => {
    const { userId } = doctorParamsSchema.parse(req.params);
    // The service must throw AppError.notFound(); it must never return null into a 200.
    const doctor = await service.getDoctor(userId);
    res.json({ success: true, data: doctor });
};

export const listDoctors: RequestHandler = async (req, res) => {
    const query = listDoctorsQuerySchema.parse(req.query);
    const data = await service.listDoctors(query);
    res.json({ success: true, data });
};
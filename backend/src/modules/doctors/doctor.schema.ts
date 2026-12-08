import { z } from "zod";
import { DEPARTMENTS } from "./doctor.model.js";

const objectId =  z.string().regex(/^[0-9a-fA-F]{24}$/, "Invalid id");

export const doctorParamsSchema = z.object({ userId: objectId });

export const upsertProfileSchema = z.object({ 
    department: z.enum(DEPARTMENTS),
    specialization: z.string().trim().min(2).max(80),
    experienceYears: z.number().int().min(0).max(60),
    consultationFee: z.number().min(0).max(100000),
    bio: z.string().trim().max(1000).optional(),
});

export const listDoctorsQuerySchema = z.object({
    department: z.enum(DEPARTMENTS).optional(),
    q: z.string().trim().min(1).max(60).optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(12),
});

export type upsertProfileInput = z.infer<typeof upsertProfileSchema>;
export type ListDoctorsQuery = z.infer<typeof listDoctorsQuerySchema>;
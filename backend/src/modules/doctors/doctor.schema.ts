import { z } from "zod";
import { objectId } from "../../utils/schema.js";
import { DEPARTMENTS } from "./doctor.constants.js";

const intParam = z.string().regex(/^\d{1,6}$/, "Expected a whole number").transform(Number);

export const doctorParamsSchema = z.strictObject({ userId: objectId });

export const upsertProfileSchema = z.strictObject({
    department: z.enum(DEPARTMENTS),
    specialization: z.string().trim().min(2).max(80),
    experienceYears: z.number().int().min(0).max(60),
    consultationFee: z.number().int().min(0).max(100_000), // whole rupees
    bio: z.string().trim().max(1000).optional(),
});

export const listDoctorsQuerySchema = z.strictObject({
    department: z.enum(DEPARTMENTS).optional(),
    q: z.string().trim().min(1).max(60).optional(),
    page: intParam.pipe(z.number().int().min(1).max(500)).default(1),
    limit: intParam.pipe(z.number().int().min(1).max(50)).default(12),
});

export type UpsertProfileInput = z.infer<typeof upsertProfileSchema>;
export type ListDoctorsQuery = z.infer<typeof listDoctorsQuerySchema>;
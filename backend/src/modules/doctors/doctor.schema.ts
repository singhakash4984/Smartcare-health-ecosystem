import { z } from "zod";
import { dateField, timeField, objectId } from "../../utils/schema.js"; // NEW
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

// NEW: GET /:userId/slots?date=YYYY-MM-DD
// Only "is this a real calendar day". The booking WINDOW (not in the past, at most
// N days ahead) is a business rule and lives in the service, using clinicNow().
export const slotsQuerySchema = z.strictObject({ date: dateField });

// NEW: PUT /:userId/schedule. The shape is a GUESS: one window per weekday.
// Reconcile with your schedule model before shipping.
const dayWindow = z
    .strictObject({
        dayOfWeek: z.number().int().min(0).max(6), // 0 = Sunday, matching dayOfWeek() in time.ts
        start: timeField,
        end: timeField,
    })
    // String comparison is valid ONLY because timeField guarantees zero-padded 24h "HH:mm".
    .refine((d) => d.start < d.end, { path: ["end"], message: "end must be after start" });

export const scheduleBodySchema = z.strictObject({
    days: z
        .array(dayWindow)
        .max(7)
        .refine((a) => new Set(a.map((d) => d.dayOfWeek)).size === a.length, "duplicate dayOfWeek"),
});

export type UpsertProfileInput = z.infer<typeof upsertProfileSchema>;
export type ListDoctorsQuery = z.infer<typeof listDoctorsQuerySchema>;
export type ScheduleBody = z.infer<typeof scheduleBodySchema>;
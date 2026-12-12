import { z } from "zod";
import { dateField, objectId } from "../../utils/schema.js";
import { LIMITS, MAX_PRESCRIPTIONS } from "./consultation.constants.js";

const intParam = z.string().regex(/^\d{1,6}$/, "Expected a whole number").transform(Number);

const prescriptionItem = z.strictObject({
    medicine: z.string().trim().min(1).max(LIMITS.medicine),
    dosage: z.string().trim().min(1).max(LIMITS.dosage),
    frequency: z.string().trim().min(1).max(LIMITS.frequency),
    durationDays: z.number().int().min(1).max(LIMITS.maxDurationDays),
    instructions: z.string().trim().min(1).max(LIMITS.instructions).optional(),
});

// doctorId, patientId and date are deliberately absent: the service derives them from the appointment.
export const createConsultationSchema = z.strictObject({
    appointmentId: objectId,
    symptoms: z.string().trim().min(1).max(LIMITS.symptoms).optional(),
    diagnosis: z.string().trim().min(1).max(LIMITS.diagnosis),
    notes: z.string().trim().min(1).max(LIMITS.notes).optional(),
    treatmentPlan: z.string().trim().min(1).max(LIMITS.treatmentPlan).optional(),
    prescriptions: z.array(prescriptionItem).max(MAX_PRESCRIPTIONS).default([]),
    followUpDate: dateField.optional(),
});

export const consultationParamsSchema = z.strictObject({ id: objectId });
export const patientParamsSchema = z.strictObject({ patientId: objectId });

export const listConsultationsQuerySchema = z.strictObject({
    page: intParam.pipe(z.number().int().min(1).max(500)).default(1),
    limit: intParam.pipe(z.number().int().min(1).max(50)).default(20),
});

export type CreateConsultationInput = z.infer<typeof createConsultationSchema>;
export type ListConsultationsQuery = z.infer<typeof listConsultationsQuerySchema>;
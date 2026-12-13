import { z } from "zod";
import { dateField, objectId, timeField } from "../../utils/schema.js";
import { APPOINTMENT_STATUSES, REASON_MAX_LENGTH } from "./appointment.constants.js";

// Digits only: Number("0x10") and Number("1e1") are valid JS but not valid page numbers.
const intParam = z.string().regex(/^\d{1,6}$/, "Expected a whole number").transform(Number);

export const bookAppointmentSchema = z.strictObject({
    doctorId: objectId,
    date: dateField,
    startTime: timeField,
    reason: z.string().trim().min(1).max(REASON_MAX_LENGTH).optional(),
});

// Reception books ON BEHALF of a patient: the same fields plus the patient's id.
// Patients can never send `patientId`: bookAppointmentSchema stays strict without it.
export const bookForPatientSchema = bookAppointmentSchema.extend({ patientId: objectId });

// Same doctor only: changing doctor means cancel and rebook.
export const rescheduleAppointmentSchema = z.strictObject({
    date: dateField,
    startTime: timeField,
});

export const appointmentParamsSchema = z.strictObject({ id: objectId });

// Shared by both list endpoints so paging and date rules cannot drift apart.
const listFields = {
    status: z.enum(APPOINTMENT_STATUSES).optional(),
    from: dateField.optional(),
    to: dateField.optional(),
    page: intParam.pipe(z.number().int().min(1).max(500)).default(1),
    limit: intParam.pipe(z.number().int().min(1).max(50)).default(20),
};

// String comparison is valid because dateField guarantees zero-padded YYYY-MM-DD.
const rangeIsOrdered = (q: { from?: string | undefined; to?: string | undefined }) =>
    !q.from || !q.to || q.from <= q.to;
const rangeIssue = { path: ["to"], message: "to must not be before from" };

export const listMyAppointmentsQuerySchema = z.strictObject(listFields).refine(rangeIsOrdered, rangeIssue);

// Clinic-wide list for reception and admin: can also filter by doctor and patient.
export const listAppointmentsQuerySchema = z
    .strictObject({
        ...listFields,
        doctorId: objectId.optional(),
        patientId: objectId.optional(),
    })
    .refine(rangeIsOrdered, rangeIssue);

export type BookAppointmentInput = z.infer<typeof bookAppointmentSchema>;
export type BookForPatientInput = z.infer<typeof bookForPatientSchema>;
export type RescheduleAppointmentInput = z.infer<typeof rescheduleAppointmentSchema>;
export type ListMyAppointmentsQuery = z.infer<typeof listMyAppointmentsQuerySchema>;
export type ListAppointmentsQuery = z.infer<typeof listAppointmentsQuerySchema>;
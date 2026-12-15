import { z } from "zod";
import { addDays } from "../../utils/clinic-time.js";
import { dateField, objectId } from "../../utils/schema.js";
import {
    IDEMPOTENCY_KEY_RE,
    INVOICE_STATUSES,
    MAX_PAISE,
    PAYMENT_METHODS,
    SUMMARY_MAX_DAYS,
} from "./billing.constants.js";

const intParam = z.string().regex(/^\d{1,6}$/, "Expected a whole number").transform(Number);

// The amount and doctor come from the server, never the client.
export const createInvoiceSchema = z.strictObject({ appointmentId: objectId });

export const recordPaymentSchema = z.strictObject({
    amountPaise: z.number().int().min(1).max(MAX_PAISE),
    method: z.enum(PAYMENT_METHODS),
});

// Header, not body: the key identifies the ATTEMPT, not the payment's content.
export const idempotencyKeySchema = z
    .string({ error: "Idempotency-Key header is required" })
    .regex(IDEMPOTENCY_KEY_RE, "Idempotency-Key must be 8-64 characters of letters, digits, _ or -");

export const invoiceParamsSchema = z.strictObject({ id: objectId });
export const paymentParamsSchema = z.strictObject({ id: objectId, paymentId: objectId });
export const patientParamsSchema = z.strictObject({ patientId: objectId });

export const listInvoicesQuerySchema = z.strictObject({
    status: z.enum(INVOICE_STATUSES).optional(),
    page: intParam.pipe(z.number().int().min(1).max(500)).default(1),
    limit: intParam.pipe(z.number().int().min(1).max(50)).default(20),
});

// Both ends are clinic-local calendar days and INCLUSIVE. Both optional: the service defaults
// to the last SUMMARY_DEFAULT_DAYS days. String comparison is valid because dateField is zero-padded.
export const financialSummaryQuerySchema = z
    .strictObject({ from: dateField.optional(), to: dateField.optional() })
    .refine((q) => !q.from || !q.to || q.from <= q.to, { path: ["to"], message: "to must not be before from" })
    .refine((q) => !q.from || !q.to || q.to <= addDays(q.from, SUMMARY_MAX_DAYS - 1), {
        path: ["to"],
        message: `Range cannot exceed ${SUMMARY_MAX_DAYS} days`,
    });

export type RecordPaymentInput = z.infer<typeof recordPaymentSchema>;
export type ListInvoicesQuery = z.infer<typeof listInvoicesQuerySchema>;
export type FinancialSummaryQuery = z.infer<typeof financialSummaryQuerySchema>;
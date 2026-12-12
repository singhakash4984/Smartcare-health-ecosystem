import { z } from "zod";
import { objectId } from "../../utils/schema.js";
import {
    IDEMPOTENCY_KEY_RE,
    INVOICE_STATUSES,
    MAX_PAISE,
    PAYMENT_METHODS,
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
export const patientParamsSchema = z.strictObject({ patientId: objectId });

export const listInvoicesQuerySchema = z.strictObject({
    status: z.enum(INVOICE_STATUSES).optional(),
    page: intParam.pipe(z.number().int().min(1).max(500)).default(1),
    limit: intParam.pipe(z.number().int().min(1).max(50)).default(20),
});

export type RecordPaymentInput = z.infer<typeof recordPaymentSchema>;
export type ListInvoicesQuery = z.infer<typeof listInvoicesQuerySchema>;
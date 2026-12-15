import { model, Schema, type InferSchemaType } from "mongoose";
import { INVOICE_STATUSES, MAX_PAISE, PAYMENT_METHODS } from "./billing.constants.js";

const paise = (extra: Record<string, unknown> = {}) => ({
    type: Number,
    required: true,
    min: 0,
    max: MAX_PAISE,
    validate: { validator: Number.isInteger, message: "{PATH} must be whole paise" },
    ...extra,
});

const invoiceSchema = new Schema(
    {
        appointmentId: { type: Schema.Types.ObjectId, ref: "Appointment", required: true, immutable: true },
        patientId: { type: Schema.Types.ObjectId, ref: "User", required: true, immutable: true },
        doctorId: { type: Schema.Types.ObjectId, ref: "User", required: true, immutable: true },
        description: { type: String, required: true, trim: true, maxlength: 200, immutable: true },
        totalPaise: paise({ min: 1, immutable: true }),
        paidPaise: paise({ default: 0 }),
        status: { type: String, enum: INVOICE_STATUSES, default: "unpaid", required: true },
    },
    { timestamps: true, strict: "throw" },
);

// With autoIndex off in production these exist only after sync:indexes runs.
// One invoice per appointment: this is the double-billing guard.
invoiceSchema.index({ appointmentId: 1 }, { unique: true });
invoiceSchema.index({ patientId: 1, createdAt: -1, _id: -1 });
// Financial summary: invoices created in a date range.
invoiceSchema.index({ createdAt: -1 });

const paymentSchema = new Schema(
    {
        invoiceId: { type: Schema.Types.ObjectId, ref: "Invoice", required: true, immutable: true },
        patientId: { type: Schema.Types.ObjectId, ref: "User", required: true, immutable: true },
        amountPaise: paise({ min: 1, immutable: true }),
        method: { type: String, enum: PAYMENT_METHODS, required: true, immutable: true },
        idempotencyKey: { type: String, required: true, immutable: true, maxlength: 64 },
        recordedBy: { type: Schema.Types.ObjectId, ref: "User", required: true, immutable: true },
    },
    // Payments are never edited. A mistake is corrected by a refund record (a later module).
    { timestamps: { createdAt: true, updatedAt: false }, strict: "throw" },
);

// The idempotency guard: the same key on the same invoice can exist exactly once.
paymentSchema.index({ invoiceId: 1, idempotencyKey: 1 }, { unique: true });
paymentSchema.index({ invoiceId: 1, createdAt: 1 });
// Financial summary: payments received in a date range.
paymentSchema.index({ createdAt: -1 });

export type Invoice = InferSchemaType<typeof invoiceSchema>;
export type Payment = InferSchemaType<typeof paymentSchema>;
export const InvoiceModel = model("Invoice", invoiceSchema);
export const PaymentModel = model("Payment", paymentSchema);
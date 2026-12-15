import type { Types } from "mongoose";
import { AppError } from "../../utils/app-error.js";
import { addDays, clinicNow } from "../../utils/clinic-time.js";
import { logger } from "../../utils/logger.js";
import type { AuthUser } from "../../utils/tokens.js";
import { AppointmentModel } from "../appointments/appointment.model.js";
import { recordAudit } from "../audit/audit.service.js";
import { DoctorProfileModel } from "../doctors/doctor.model.js";
import { notify } from "../notification/notification.service.js";
import { UserModel } from "../users/user.model.js";
import { CLINIC_NAME, PAYMENT_METHODS, SUMMARY_DEFAULT_DAYS } from "./billing.constants.js";
import { InvoiceModel, PaymentModel, type Invoice, type Payment } from "./billing.model.js";
import type { FinancialSummaryQuery, ListInvoicesQuery, RecordPaymentInput } from "./billing.schema.js";

type InvoiceRow = Invoice & { _id: Types.ObjectId };
type PaymentRow = Payment & { _id: Types.ObjectId };

const STAFF = new Set(["receptionist", "admin"]);

// Allowlist DTOs. Amounts leave as integer paise: formatting is the frontend's job.
function toInvoice(i: InvoiceRow) {
    return {
        id: i._id.toString(),
        appointmentId: i.appointmentId.toString(),
        patientId: i.patientId.toString(),
        doctorId: i.doctorId.toString(),
        description: i.description,
        totalPaise: i.totalPaise,
        paidPaise: i.paidPaise,
        balancePaise: i.totalPaise - i.paidPaise,
        status: i.status,
        createdAt: i.createdAt,
    };
}

// Derived, not stored: the clinic-local day plus the tail of the payment id. No counter to keep
// atomic, no extra field to migrate, and the same payment always prints the same number.
// It is a human-friendly LABEL, not a key: two payments could in theory share a tail, so lookups
// always go by payment id (the receipt URL), never by this number.
function receiptNumber(p: PaymentRow) {
    const day = clinicNow(p.createdAt).date.replaceAll("-", "");
    return `RCPT-${day}-${p._id.toString().slice(-12).toUpperCase()}`;
}

function toPayment(p: PaymentRow) {
    return {
        id: p._id.toString(),
        invoiceId: p.invoiceId.toString(),
        receiptNumber: receiptNumber(p),
        amountPaise: p.amountPaise,
        method: p.method,
        createdAt: p.createdAt,
    };
}

const isDuplicateKey = (err: unknown): boolean =>
    typeof err === "object" && err !== null && (err as { code?: unknown }).code === 11000;

const invoiceNotFound = () => AppError.notFound("Invoice not found", { code: "INVOICE_NOT_FOUND" });

export async function createInvoice(actor: AuthUser, appointmentId: string, requestId?: string) {
    if (!STAFF.has(actor.role)) throw AppError.forbidden(); // fail closed, whatever the router says

    const appt = await AppointmentModel.findById(appointmentId).lean();
    if (!appt) throw AppError.notFound("Appointment not found", { code: "APPOINTMENT_NOT_FOUND" });
    if (appt.status !== "completed") {
        throw AppError.conflict("Only a completed appointment can be billed", { code: "NOT_BILLABLE" });
    }

    const profile = await DoctorProfileModel.findOne({ userId: appt.doctorId }).select("consultationFee").lean();
    if (!profile) throw AppError.conflict("Doctor has no fee set", { code: "FEE_NOT_SET" });

    const totalPaise = profile.consultationFee * 100; // whole rupees -> integer paise
    if (totalPaise < 1) throw AppError.conflict("This consultation has no charge", { code: "NO_CHARGE" });

    let created;
    try {
        created = await InvoiceModel.create({
            appointmentId: appt._id,
            patientId: appt.patientId,
            doctorId: appt.doctorId,
            description: "Consultation fee",
            totalPaise, // snapshot: a later fee change must never rewrite an issued invoice
        });
    } catch (err) {
        if (isDuplicateKey(err)) {
            throw AppError.conflict("This appointment is already invoiced", { code: "INVOICE_EXISTS", cause: err });
        }
        throw err;
    }

    await recordAudit({
        actorId: actor.id,
        actorRole: actor.role,
        action: "invoice.create",
        subjectPatientId: String(appt.patientId),
        outcome: "allowed",
        view: "full",
        ...(requestId && { requestId }),
    });

    // Best-effort: a failed notification must never fail (or undo) an invoice that already exists.
    try {
        await notify({
            userId: String(appt.patientId),
            type: "invoice.created",
            title: "New invoice",
            body: "A new invoice is available.", // generic on purpose: no amounts, no clinical text
            ref: `invoice:${created._id}`,
            dedupeKey: `invoice:${created._id}`,
        });
    } catch (err) {
        logger.warn({ err, invoiceId: String(created._id) }, "notification failed");
    }

    return toInvoice(created.toObject());
}

export async function getInvoice(actor: AuthUser, id: string, requestId?: string) {
    const inv = await InvoiceModel.findById(id).lean();
    if (!inv) throw invoiceNotFound();

    const allowed = STAFF.has(actor.role) || (actor.role === "patient" && String(inv.patientId) === actor.id);

    // Audit BEFORE answering, denied attempts included. If this throws, no data leaves.
    await recordAudit({
        actorId: actor.id,
        actorRole: actor.role,
        action: "invoice.read",
        subjectPatientId: String(inv.patientId),
        outcome: allowed ? "allowed" : "denied",
        ...(allowed && { view: "full" as const }),
        ...(requestId && { requestId }),
    });

    if (!allowed) throw invoiceNotFound(); // 404, not 403: don't confirm the id exists
    return toInvoice(inv);
}

export async function listInvoices(
    actor: AuthUser,
    patientId: string,
    query: ListInvoicesQuery,
    requestId?: string,
) {
    const allowed = STAFF.has(actor.role) || (actor.role === "patient" && actor.id === patientId);

    await recordAudit({
        actorId: actor.id,
        actorRole: actor.role,
        action: "invoice.list",
        subjectPatientId: patientId,
        outcome: allowed ? "allowed" : "denied",
        ...(allowed && { view: "full" as const }),
        ...(requestId && { requestId }),
    });
    if (!allowed) throw AppError.notFound("Patient not found", { code: "PATIENT_NOT_FOUND" });

    const { status, page, limit } = query;
    const filter = { patientId, ...(status && { status }) };

    const [rows, total] = await Promise.all([
        InvoiceModel.find(filter)
            .sort({ createdAt: -1, _id: -1 })
            .skip((page - 1) * limit)
            .limit(limit)
            .lean(),
        InvoiceModel.countDocuments(filter),
    ]);
    return { items: rows.map(toInvoice), page, limit, total, totalPages: Math.ceil(total / limit) };
}

export async function recordPayment(
    actor: AuthUser,
    invoiceId: string,
    input: RecordPaymentInput,
    idempotencyKey: string,
    requestId?: string,
) {
    if (!STAFF.has(actor.role)) throw AppError.forbidden();

    const inv = await InvoiceModel.findById(invoiceId).lean();
    if (!inv) throw invoiceNotFound();

    // Replay: the same key returns the original result and never charges twice.
    const replay = async (existing: PaymentRow) => {
        if (existing.amountPaise !== input.amountPaise || existing.method !== input.method) {
            // Same key, different request: a client bug that must be loud, not silently "fixed".
            throw AppError.conflict("Idempotency-Key was already used for a different payment", {
                code: "IDEMPOTENCY_KEY_REUSED",
            });
        }
        const current = await InvoiceModel.findById(invoiceId).lean();
        return { payment: toPayment(existing), invoice: toInvoice(current ?? inv), replayed: true as const };
    };

    const existing = await PaymentModel.findOne({ invoiceId, idempotencyKey }).lean();
    if (existing) return replay(existing);

    if (inv.status !== "unpaid") {
        throw AppError.conflict(`A ${inv.status} invoice cannot take payments`, { code: "NOT_PAYABLE" });
    }
    if (input.amountPaise > inv.totalPaise - inv.paidPaise) {
        throw AppError.conflict("Amount exceeds the outstanding balance", { code: "OVERPAYMENT" });
    }

    // Step 1: the payment row. Its unique (invoiceId, key) index makes a concurrent retry lose here.
    let payment;
    try {
        payment = await PaymentModel.create({
            invoiceId: inv._id,
            patientId: inv.patientId,
            amountPaise: input.amountPaise,
            method: input.method,
            idempotencyKey,
            recordedBy: actor.id,
        });
    } catch (err) {
        if (isDuplicateKey(err)) {
            const winner = await PaymentModel.findOne({ invoiceId, idempotencyKey }).lean();
            if (winner) return replay(winner);
        }
        throw err;
    }

    // Step 2: apply it. ONE conditional pipeline update: the balance check, the increment and the
    // status flip are a single atomic operation, so two payments can never overspend the invoice.
    const amount = input.amountPaise;
    const updated = await InvoiceModel.findOneAndUpdate(
        {
            _id: inv._id,
            status: "unpaid",
            $expr: { $lte: [{ $add: ["$paidPaise", amount] }, "$totalPaise"] },
        },
        [
            { $set: { paidPaise: { $add: ["$paidPaise", amount] } } },
            { $set: { status: { $cond: [{ $eq: ["$paidPaise", "$totalPaise"] }, "paid", "unpaid"] } } },
        ],
        { returnDocument: "after" }, // pipeline updates skip validators: the filter is the guard
    ).lean();

    if (!updated) {
        // Lost a race (another payment took the balance, or the invoice was voided): undo step 1.
        try {
            await PaymentModel.deleteOne({ _id: payment._id });
        } catch (err) {
            // A payment row with no matching invoice update: surface it for reconciliation.
            logger.error({ err, paymentId: String(payment._id) }, "payment rollback failed");
        }
        throw AppError.conflict("Invoice balance changed, reload and retry", { code: "BALANCE_CHANGED" });
    }

    await recordAudit({
        actorId: actor.id,
        actorRole: actor.role,
        action: "payment.record",
        subjectPatientId: String(inv.patientId),
        outcome: "allowed",
        view: "full",
        ...(requestId && { requestId }),
    });

        // Best-effort, like the invoice notification: the money already moved, so a failed alert
    // must not turn a successful payment into an error.
    try {
        await notify({
            userId: String(inv.patientId),
            type: "payment.received",
            title: "Payment received",
            body: "A payment was recorded on your invoice.", // generic on purpose: no amounts
            ref: `invoice:${inv._id}`,
            dedupeKey: `payment:${payment._id}`,
        });
    } catch (err) {
        logger.warn({ err, paymentId: String(payment._id) }, "notification failed");
    }

    return { payment: toPayment(payment.toObject()), invoice: toInvoice(updated), replayed: false as const };
}


// Same rule as getInvoice: staff see any invoice, a patient only their own. Callers answer a
// "no" with 404, never 403, so an invoice id cannot be probed.
const canReadInvoice = (actor: AuthUser, inv: InvoiceRow) =>
    STAFF.has(actor.role) || (actor.role === "patient" && String(inv.patientId) === actor.id);

export async function listPayments(actor: AuthUser, invoiceId: string, requestId?: string) {
    const inv = await InvoiceModel.findById(invoiceId).lean();
    if (!inv) throw invoiceNotFound();

    const allowed = canReadInvoice(actor, inv);
    await recordAudit({
        actorId: actor.id,
        actorRole: actor.role,
        action: "payment.list",
        subjectPatientId: String(inv.patientId),
        outcome: allowed ? "allowed" : "denied",
        ...(allowed && { view: "full" as const }),
        ...(requestId && { requestId }),
    });
    if (!allowed) throw invoiceNotFound();

    const payments = await PaymentModel.find({ invoiceId }).sort({ createdAt: 1, _id: 1 }).lean();
    return { invoiceId, items: payments.map(toPayment) };
}

/**
 * A printable record of ONE payment. The balance is computed from the payments up to and
 * including this one, so an old receipt keeps showing what was true when it was issued.
 */
export async function getReceipt(actor: AuthUser, invoiceId: string, paymentId: string, requestId?: string) {
    const inv = await InvoiceModel.findById(invoiceId).lean();
    if (!inv) throw invoiceNotFound();

    const allowed = canReadInvoice(actor, inv);
    await recordAudit({
        actorId: actor.id,
        actorRole: actor.role,
        action: "receipt.read",
        subjectPatientId: String(inv.patientId),
        outcome: allowed ? "allowed" : "denied",
        ...(allowed && { view: "full" as const }),
        ...(requestId && { requestId }),
    });
    if (!allowed) throw invoiceNotFound();

    // The payment must belong to THIS invoice: another invoice's payment id is simply not found.
    const payments = await PaymentModel.find({ invoiceId }).sort({ createdAt: 1, _id: 1 }).lean();
    const at = payments.findIndex((p) => String(p._id) === paymentId);
    const payment = payments[at];
    if (!payment) throw AppError.notFound("Payment not found", { code: "PAYMENT_NOT_FOUND" });

    const paidThrough = payments.slice(0, at + 1).reduce((sum, p) => sum + p.amountPaise, 0);

    const people = await UserModel.find({ _id: { $in: [inv.patientId, inv.doctorId] } }).select("name").lean();
    const nameOf = (id: Types.ObjectId) => people.find((u) => String(u._id) === String(id))?.name ?? null;

    const balanceAfterPaise = inv.totalPaise - paidThrough;
    return {
        receiptNumber: receiptNumber(payment),
        issuedAt: payment.createdAt,
        clinic: CLINIC_NAME,
        patient: { id: String(inv.patientId), name: nameOf(inv.patientId) },
        doctor: { id: String(inv.doctorId), name: nameOf(inv.doctorId) },
        invoice: { id: String(inv._id), description: inv.description, totalPaise: inv.totalPaise },
        payment: { id: String(payment._id), amountPaise: payment.amountPaise, method: payment.method },
        balanceAfterPaise,
        paidInFull: balanceAfterPaise === 0,
    };
}

const MS_PER_DAY = 86_400_000;
// A clinic-local calendar day is [00:00, next 00:00) in +05:30. Asia/Kolkata has no DST,
// so a fixed offset is exact. (Change this if the clinic ever moves timezone.)
const dayStart = (date: string) => new Date(`${date}T00:00:00+05:30`);

/** Money in, money outstanding, by method and by day. Admin only: this is the clinic's whole income. */
export async function getFinancialSummary(actor: AuthUser, query: FinancialSummaryQuery, requestId?: string) {
    if (actor.role !== "admin") throw AppError.forbidden(); // fail closed, whatever the router says

    const to = query.to ?? clinicNow().date;
    const from = query.from ?? addDays(to, -(SUMMARY_DEFAULT_DAYS - 1));
    const range = { $gte: dayStart(from), $lt: new Date(dayStart(to).getTime() + MS_PER_DAY) };

    await recordAudit({
        actorId: actor.id,
        actorRole: actor.role,
        action: "finance.summary.read",
        outcome: "allowed",
        ...(requestId && { requestId }),
    });

    const [invoiceRows, paymentFacets, outstanding] = await Promise.all([
        InvoiceModel.aggregate<{ _id: string; n: number; totalPaise: number }>([
            { $match: { createdAt: range } },
            { $group: { _id: "$status", n: { $sum: 1 }, totalPaise: { $sum: "$totalPaise" } } },
        ]),
        PaymentModel.aggregate<{
            byMethod: { _id: string; n: number; amountPaise: number }[];
            byDay: { _id: string; n: number; amountPaise: number }[];
        }>([
            { $match: { createdAt: range } },
            {
                $facet: {
                    byMethod: [{ $group: { _id: "$method", n: { $sum: 1 }, amountPaise: { $sum: "$amountPaise" } } }],
                    byDay: [
                        {
                            $group: {
                                _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt", timezone: "Asia/Kolkata" } },
                                n: { $sum: 1 },
                                amountPaise: { $sum: "$amountPaise" },
                            },
                        },
                        { $sort: { _id: 1 } },
                    ],
                },
            },
        ]),
        // Everything still owed on open invoices, whenever they were created.
        InvoiceModel.aggregate<{ _id: null; paise: number }>([
            { $match: { status: "unpaid" } },
            { $group: { _id: null, paise: { $sum: { $subtract: ["$totalPaise", "$paidPaise"] } } } },
        ]),
    ]);

    const facets = paymentFacets[0] ?? { byMethod: [], byDay: [] };
    const byStatus = Object.fromEntries(invoiceRows.map((r) => [r._id, r.n]));
    const methods = Object.fromEntries(facets.byMethod.map((r) => [r._id, r]));

    return {
        from,
        to,
        invoices: {
            count: invoiceRows.reduce((sum, r) => sum + r.n, 0),
            billedPaise: invoiceRows.filter((r) => r._id !== "void").reduce((sum, r) => sum + r.totalPaise, 0),
            byStatus: { unpaid: byStatus.unpaid ?? 0, paid: byStatus.paid ?? 0, void: byStatus.void ?? 0 },
        },
        collections: {
            count: facets.byMethod.reduce((sum, r) => sum + r.n, 0),
            collectedPaise: facets.byMethod.reduce((sum, r) => sum + r.amountPaise, 0),
            // Every method is always present, so a chart never has to guess a missing key.
            byMethod: Object.fromEntries(
                PAYMENT_METHODS.map((m) => [m, { count: methods[m]?.n ?? 0, amountPaise: methods[m]?.amountPaise ?? 0 }]),
            ),
            byDay: facets.byDay.map((r) => ({ date: r._id, count: r.n, amountPaise: r.amountPaise })),
        },
        outstandingPaise: outstanding[0]?.paise ?? 0,
    };
}
import type { Request, RequestHandler } from "express";
import {
    createInvoiceSchema,
    financialSummaryQuerySchema,
    idempotencyKeySchema,
    invoiceParamsSchema,
    listInvoicesQuerySchema,
    patientParamsSchema,
    paymentParamsSchema,
    recordPaymentSchema,
} from "./billing.schema.js";
import * as service from "./billing.service.js";

function actorOf(req: Request) {
    const actor = req.user;
    if (!actor) throw new Error("billing handler ran before authenticate(); fix route order");
    return actor;
}

export const createInvoice: RequestHandler = async (req, res) => {
    const actor = actorOf(req);
    const { appointmentId } = createInvoiceSchema.parse(req.body);
    const invoice = await service.createInvoice(actor, appointmentId, req.id as string);
    req.log.info({ userId: actor.id, invoiceId: invoice.id }, "invoice created");
    res.status(201).json({ success: true, data: invoice });
};

export const getInvoice: RequestHandler = async (req, res) => {
    const actor = actorOf(req);
    const { id } = invoiceParamsSchema.parse(req.params);
    res.json({ success: true, data: await service.getInvoice(actor, id, req.id as string) });
};

export const listMine: RequestHandler = async (req, res) => {
    const actor = actorOf(req);
    const query = listInvoicesQuerySchema.parse(req.query);
    res.json({ success: true, data: await service.listInvoices(actor, actor.id, query, req.id as string) });
};

export const listForPatient: RequestHandler = async (req, res) => {
    const actor = actorOf(req);
    const { patientId } = patientParamsSchema.parse(req.params);
    const query = listInvoicesQuerySchema.parse(req.query);
    res.json({ success: true, data: await service.listInvoices(actor, patientId, query, req.id as string) });
};

export const recordPayment: RequestHandler = async (req, res) => {
    const actor = actorOf(req);
    const { id } = invoiceParamsSchema.parse(req.params);
    const idempotencyKey = idempotencyKeySchema.parse(req.get("idempotency-key"));
    const input = recordPaymentSchema.parse(req.body);

    const result = await service.recordPayment(actor, id, input, idempotencyKey, req.id as string);

    req.log.info(
        { userId: actor.id, invoiceId: id, paymentId: result.payment.id, replayed: result.replayed },
        "payment recorded",
    );
    // 201 for a new payment, 200 for a replay: the client can tell, and the money moved once.
    res.status(result.replayed ? 200 : 201).json({
        success: true,
        data: { payment: result.payment, invoice: result.invoice },
    });
};


export const listPayments: RequestHandler = async (req, res) => {
    const actor = actorOf(req);
    const { id } = invoiceParamsSchema.parse(req.params);
    res.json({ success: true, data: await service.listPayments(actor, id, req.id as string) });
};

export const getReceipt: RequestHandler = async (req, res) => {
    const actor = actorOf(req);
    const { id, paymentId } = paymentParamsSchema.parse(req.params);
    res.json({ success: true, data: await service.getReceipt(actor, id, paymentId, req.id as string) });
};

export const getSummary: RequestHandler = async (req, res) => {
    const actor = actorOf(req);
    const query = financialSummaryQuerySchema.parse(req.query);
    res.json({ success: true, data: await service.getFinancialSummary(actor, query, req.id as string) });
};
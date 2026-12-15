import type { Types } from "mongoose";
import { AppError } from "../../utils/app-error.js";
import type { AuthUser } from "../../utils/tokens.js";
import { logger } from "../../utils/logger.js";
import { recordAudit } from "../audit/audit.service.js";
import { ConsultationModel } from "../consultation/consultation.model.js";
import { notify } from "../notification/notification.service.js";
import { LabOrderModel, type LabOrder } from "./lab.model.js";
import type {
    CreateOrderInput,
    MineQuery,
    QueueQuery,
    RecordResultsInput,
} from "./lab.schema.js";

type Row = LabOrder & { _id: Types.ObjectId };
type View = "patient" | "doctor" | "lab";

// Allowlist DTO. Results are shown only once the order is completed, so a half-entered
// state can never reach a patient. The lab view never carries notes beyond the test request.
function toOrder(o: Row, view: View) {
    const base = {
        id: o._id.toString(),
        consultationId: o.consultationId.toString(),
        patientId: o.patientId.toString(),
        testName: o.testName,
        notes: o.notes ?? null,
        status: o.status,
        createdAt: o.createdAt,
        sampleCollectedAt: o.sampleCollectedAt ?? null,
        completedAt: o.completedAt ?? null,
    };
    const withDoctor = view === "patient" ? base : { ...base, doctorId: o.doctorId.toString() };
    if (o.status !== "completed") return withDoctor;
    return {
        ...withDoctor,
        results: o.results.map((r) => ({
            parameter: r.parameter,
            value: r.value,
            unit: r.unit ?? null,
            referenceRange: r.referenceRange ?? null,
            flag: r.flag ?? null,
        })),
        summary: o.summary ?? null,
    };
}

const isDuplicateKey = (err: unknown): boolean =>
    typeof err === "object" && err !== null && (err as { code?: unknown }).code === 11000;

const orderNotFound = () => AppError.notFound("Lab order not found", { code: "LAB_ORDER_NOT_FOUND" });

export async function createOrder(
    actor: AuthUser,
    input: CreateOrderInput,
    requestId?: string,
) {
    if (actor.role !== "doctor") throw AppError.forbidden(); // fail closed, whatever the router says

    // Ownership lives in the QUERY: another doctor's consultation simply doesn't exist for you.
    const c = await ConsultationModel.findOne({ _id: input.consultationId, doctorId: actor.id })
        .select("patientId doctorId")
        .lean();
    if (!c) throw AppError.notFound("Consultation not found", { code: "CONSULTATION_NOT_FOUND" });

    let created;
    try {
        created = await LabOrderModel.create({
            consultationId: c._id,
            doctorId: c.doctorId,
            patientId: c.patientId,
            testName: input.testName,
            testNameLower: input.testName.toLowerCase(),
            ...(input.notes !== undefined && { notes: input.notes }),
        });
    } catch (err) {
        if (isDuplicateKey(err)) {
            throw AppError.conflict("This test is already ordered for this consultation", {
                code: "LAB_ORDER_EXISTS",
                cause: err,
            });
        }
        throw err;
    }

    await recordAudit({
        actorId: actor.id,
        actorRole: actor.role,
        action: "lab.order.create",
        subjectPatientId: String(c.patientId),
        outcome: "allowed",
        view: "full",
        ...(requestId && { requestId }),
    });
    return toOrder(created.toObject(), "doctor");
}

export async function getOrder(actor: AuthUser, id: string, requestId?: string) {
    const o = await LabOrderModel.findById(id).lean();
    if (!o) throw orderNotFound();

    const view: View | null =
        actor.role === "lab"
            ? "lab"
            : actor.role === "patient" && String(o.patientId) === actor.id
              ? "patient"
              : actor.role === "doctor" && String(o.doctorId) === actor.id
                ? "doctor"
                : null;

    // Audit BEFORE answering, denied attempts included. If this throws, no data leaves.
    await recordAudit({
        actorId: actor.id,
        actorRole: actor.role,
        action: "lab.order.read",
        subjectPatientId: String(o.patientId),
        outcome: view ? "allowed" : "denied",
        ...(view && { view: "full" as const }),
        ...(requestId && { requestId }),
    });

    if (!view) throw orderNotFound(); // 404, not 403: don't confirm the id exists
    return toOrder(o, view);
}

export async function listMine(actor: AuthUser, query: MineQuery, requestId?: string) {
    // The scope IS the policy.
    let scope: { patientId: string } | { doctorId: string };
    let view: View;
    if (actor.role === "patient") {
        scope = { patientId: actor.id };
        view = "patient";
    } else if (actor.role === "doctor") {
        scope = { doctorId: actor.id };
        view = "doctor";
    } else {
        throw AppError.forbidden();
    }

    // Own-scope lists are audited against the patient they concern: for a doctor that is many
    // patients, so only the patient's own list writes a row here.
    if (actor.role === "patient") {
        await recordAudit({
            actorId: actor.id,
            actorRole: actor.role,
            action: "lab.order.list",
            subjectPatientId: actor.id,
            outcome: "allowed",
            view: "full",
            ...(requestId && { requestId }),
        });
    }

    const { status, page, limit } = query;
    const filter = { ...scope, ...(status && { status }) };
    const [rows, total] = await Promise.all([
        LabOrderModel.find(filter)
            .sort({ createdAt: -1, _id: -1 })
            .skip((page - 1) * limit)
            .limit(limit)
            .lean(),
        LabOrderModel.countDocuments(filter),
    ]);
    return { items: rows.map((r) => toOrder(r, view)), page, limit, total, totalPages: Math.ceil(total / limit) };
}

/** The lab's work queue: pending orders across patients, oldest first. */
export async function listQueue(actor: AuthUser, query: QueueQuery, requestId?: string) {
    if (actor.role !== "lab") throw AppError.forbidden();

    // No single patient to name, so this row has no subject.
    await recordAudit({
        actorId: actor.id,
        actorRole: actor.role,
        action: "lab.queue.read",
        outcome: "allowed",
        view: "full",
        ...(requestId && { requestId }),
    });

    const { status, page, limit } = query;
    const filter = status
        ? { status }
        : { status: { $in: ["ordered", "sample_collected"] as ("ordered" | "sample_collected")[] } };
    const [rows, total] = await Promise.all([
        LabOrderModel.find(filter)
            .sort({ createdAt: 1, _id: 1 })
            .skip((page - 1) * limit)
            .limit(limit)
            .lean(),
        LabOrderModel.countDocuments(filter),
    ]);
    return { items: rows.map((r) => toOrder(r, "lab")), page, limit, total, totalPages: Math.ceil(total / limit) };
}

// A failed conditional update is either "no such order" or "wrong state": tell them apart.
async function explainTransitionFailure(id: string, wanted: string): Promise<never> {
    const existing = await LabOrderModel.findById(id).select("status").lean();
    if (!existing) throw orderNotFound();
    throw AppError.conflict(`A ${existing.status} order cannot be moved to ${wanted}`, {
        code: "INVALID_STATE",
    });
}

export async function collectSample(actor: AuthUser, id: string, now: Date = new Date()) {
    if (actor.role !== "lab") throw AppError.forbidden();

    // Conditional, atomic: two lab staff clicking at once produce one winner and one clean 409.
    const updated = await LabOrderModel.findOneAndUpdate(
        { _id: id, status: "ordered" },
        { $set: { status: "sample_collected", sampleCollectedAt: now, collectedBy: actor.id } },
        { returnDocument: "after" },
    ).lean();
    if (!updated) return explainTransitionFailure(id, "sample_collected");
    return toOrder(updated, "lab");
}

export async function recordResults(
    actor: AuthUser,
    id: string,
    input: RecordResultsInput,
    requestId?: string,
    now: Date = new Date(),
) {
    if (actor.role !== "lab") throw AppError.forbidden();

    const updated = await LabOrderModel.findOneAndUpdate(
        { _id: id, status: "sample_collected" }, // results need a collected sample first
        {
            $set: {
                status: "completed",
                completedAt: now,
                enteredBy: actor.id,
                results: input.results,
                ...(input.summary !== undefined && { summary: input.summary }),
            },
        },
        { returnDocument: "after", runValidators: true },
    ).lean();
    if (!updated) return explainTransitionFailure(id, "completed");

    await recordAudit({
        actorId: actor.id,
        actorRole: actor.role,
        action: "lab.result.record",
        subjectPatientId: String(updated.patientId),
        outcome: "allowed",
        view: "full",
        ...(requestId && { requestId }),
    });


    // Tell the patient AND the ordering doctor. Best-effort: the results are already saved, so a
    // failed alert must not fail the lab technician's request. Generic text: no test name, no values.
    for (const userId of [String(updated.patientId), String(updated.doctorId)]) {
        try {
            await notify({
                userId,
                type: "lab.result.ready",
                title: "Lab report ready",
                body: "A lab report is ready to view.",
                ref: `lab:${updated._id}`,
                dedupeKey: `lab-ready:${updated._id}`,
            });
        } catch (err) {
            logger.warn({ err, labOrderId: String(updated._id) }, "notification failed");
        }
    }

    return toOrder(updated, "lab");
}
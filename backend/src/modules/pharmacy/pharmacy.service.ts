import type { Types } from "mongoose";
import { AppError } from "../../utils/app-error.js";
import { logger } from "../../utils/logger.js";
import type { AuthUser } from "../../utils/tokens.js";
import { recordAudit } from "../audit/audit.service.js";
import { ConsultationModel } from "../consultation/consultation.model.js";
import { MAX_STOCK } from "./pharmacy.constants.js";
import { DispenseModel, MedicineModel, type Medicine } from "./pharmacy.model.js";
import type { CreateMedicineInput, DispenseInput, ListMedicinesQuery } from "./pharmacy.schema.js";

type MedicineRow = Medicine & { _id: Types.ObjectId };

const CATALOGUE_STAFF = new Set(["pharmacist", "admin"]);

function toMedicine(m: MedicineRow) {
    return {
        id: m._id.toString(),
        name: m.name,
        unit: m.unit,
        stock: m.stock,
        reorderLevel: m.reorderLevel,
        pricePaise: m.pricePaise,
        lowStock: m.stock <= m.reorderLevel,
        isActive: m.isActive,
    };
}

const isDuplicateKey = (err: unknown): boolean =>
    typeof err === "object" && err !== null && (err as { code?: unknown }).code === 11000;

const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const consultationNotFound = () =>
    AppError.notFound("Prescription not found", { code: "PRESCRIPTION_NOT_FOUND" });

export async function createMedicine(actor: AuthUser, input: CreateMedicineInput) {
    if (!CATALOGUE_STAFF.has(actor.role)) throw AppError.forbidden();
    try {
        const m = await MedicineModel.create({ ...input, nameLower: input.name.toLowerCase() });
        return toMedicine(m.toObject());
    } catch (err) {
        if (isDuplicateKey(err)) {
            throw AppError.conflict("This medicine already exists", { code: "MEDICINE_EXISTS", cause: err });
        }
        throw err;
    }
}

export async function listMedicines(actor: AuthUser, query: ListMedicinesQuery) {
    if (!CATALOGUE_STAFF.has(actor.role) && actor.role !== "doctor") throw AppError.forbidden();

    const { q, lowStock, page, limit } = query;
    const filter = {
        isActive: true,
        // Anchored prefix on the lowercase copy: escaped (no injection) and index-friendly.
        ...(q && { nameLower: { $regex: `^${escapeRegex(q.toLowerCase())}` } }),
        ...(lowStock && { $expr: { $lte: ["$stock", "$reorderLevel"] } }),
    };

    const [rows, total] = await Promise.all([
        MedicineModel.find(filter)
            .sort({ nameLower: 1, _id: 1 })
            .skip((page - 1) * limit)
            .limit(limit)
            .lean(),
        MedicineModel.countDocuments(filter),
    ]);
    return { items: rows.map(toMedicine), page, limit, total, totalPages: Math.ceil(total / limit) };
}

export async function restock(actor: AuthUser, id: string, quantity: number) {
    if (!CATALOGUE_STAFF.has(actor.role)) throw AppError.forbidden();

    // One atomic increment. The ceiling is in the FILTER, so two restocks can't overshoot it.
    const updated = await MedicineModel.findOneAndUpdate(
        { _id: id, isActive: true, stock: { $lte: MAX_STOCK - quantity } },
        { $inc: { stock: quantity } },
        { returnDocument: "after" },
    ).lean();
    if (!updated) {
        const exists = await MedicineModel.exists({ _id: id, isActive: true });
        if (!exists) throw AppError.notFound("Medicine not found", { code: "MEDICINE_NOT_FOUND" });
        throw AppError.conflict("Stock would exceed the maximum", { code: "STOCK_LIMIT" });
    }
    return toMedicine(updated);
}

/** What a pharmacist needs to fill a prescription: the lines, and which are already dispensed. */
export async function getPrescription(actor: AuthUser, consultationId: string, requestId?: string) {
    if (actor.role !== "pharmacist") throw AppError.forbidden(); // fail closed

    const c = await ConsultationModel.findById(consultationId).select("patientId date prescriptions").lean();
    if (!c) throw consultationNotFound();

    // Audit BEFORE answering. If this throws, no prescription data leaves.
    await recordAudit({
        actorId: actor.id,
        actorRole: actor.role,
        action: "prescription.read",
        subjectPatientId: String(c.patientId),
        outcome: "allowed",
        view: "full",
        ...(requestId && { requestId }),
    });

    const done = await DispenseModel.find({ consultationId }).select("itemIndex").lean();
    const dispensed = new Set(done.map((d) => d.itemIndex));

    return {
        consultationId,
        patientId: String(c.patientId),
        date: c.date,
        // Only what dispensing needs: no diagnosis, notes or symptoms ever leave this function.
        items: c.prescriptions.map((p, i) => ({
            itemIndex: i,
            medicine: p.medicine,
            dosage: p.dosage,
            frequency: p.frequency,
            durationDays: p.durationDays,
            instructions: p.instructions ?? null,
            dispensed: dispensed.has(i),
        })),
    };
}

export async function dispense(
    actor: AuthUser,
    consultationId: string,
    itemIndex: number,
    input: DispenseInput,
    requestId?: string,
) {
    if (actor.role !== "pharmacist") throw AppError.forbidden();

    const c = await ConsultationModel.findById(consultationId).select("patientId prescriptions").lean();
    if (!c) throw consultationNotFound();
    if (itemIndex >= c.prescriptions.length) {
        throw AppError.notFound("Prescription line not found", { code: "PRESCRIPTION_ITEM_NOT_FOUND" });
    }

    const medicine = await MedicineModel.exists({ _id: input.medicineId, isActive: true });
    if (!medicine) throw AppError.notFound("Medicine not found", { code: "MEDICINE_NOT_FOUND" });

    await recordAudit({
        actorId: actor.id,
        actorRole: actor.role,
        action: "prescription.dispense",
        subjectPatientId: String(c.patientId),
        outcome: "allowed",
        view: "full",
        ...(requestId && { requestId }),
    });

    // Step 1: claim the prescription line. The unique (consultationId, itemIndex) index makes a
    // double submit, or a second pharmacist, lose HERE, before any stock moves.
    let row;
    try {
        row = await DispenseModel.create({
            consultationId,
            itemIndex,
            patientId: c.patientId,
            medicineId: input.medicineId,
            quantity: input.quantity,
            dispensedBy: actor.id,
        });
    } catch (err) {
        if (isDuplicateKey(err)) {
            throw AppError.conflict("This prescription line was already dispensed", {
                code: "ALREADY_DISPENSED",
                cause: err,
            });
        }
        throw err;
    }

    // Step 2: take the stock. The check and the decrement are ONE atomic operation, so two
    // pharmacists can never both take the last units.
    const updated = await MedicineModel.findOneAndUpdate(
        { _id: input.medicineId, isActive: true, stock: { $gte: input.quantity } },
        { $inc: { stock: -input.quantity } },
        { returnDocument: "after" },
    ).lean();

    if (!updated) {
        try {
            await DispenseModel.deleteOne({ _id: row._id }); // release the claim
        } catch (err) {
            // A dispense row with no stock taken: surface it for reconciliation.
            logger.error({ err, dispenseId: String(row._id) }, "dispense rollback failed");
        }
        throw AppError.conflict("Not enough stock to dispense", { code: "INSUFFICIENT_STOCK" });
    }

    return {
        id: row._id.toString(),
        consultationId,
        itemIndex,
        medicineId: input.medicineId,
        quantity: input.quantity,
        remainingStock: updated.stock,
        lowStock: updated.stock <= updated.reorderLevel,
    };
}
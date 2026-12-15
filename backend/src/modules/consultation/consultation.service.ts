import type { Types } from "mongoose";
import { AppError } from "../../utils/app-error.js";
import { clinicNow, toMinutes } from "../../utils/clinic-time.js";
import { logger } from "../../utils/logger.js";
import type { AuthUser } from "../../utils/tokens.js";
import { AppointmentModel } from "../appointments/appointment.model.js";
import { recordAudit } from "../audit/audit.service.js";
import { ConsultationModel, type Consultation } from "./consultation.model.js";
import type { CreateConsultationInput, ListConsultationsQuery } from "./consultation.schema.js";

type Row = Consultation & { _id: Types.ObjectId };

// Allowlist DTO.
function toConsultation(c: Row) {
    return {
        id: c._id.toString(),
        appointmentId: c.appointmentId.toString(),
        doctorId: c.doctorId.toString(),
        patientId: c.patientId.toString(),
        date: c.date,
        symptoms: c.symptoms ?? null,
        diagnosis: c.diagnosis,
        notes: c.notes ?? null,
        treatmentPlan: c.treatmentPlan ?? null,
        prescriptions: c.prescriptions.map((p) => ({
            medicine: p.medicine,
            dosage: p.dosage,
            frequency: p.frequency,
            durationDays: p.durationDays,
            instructions: p.instructions ?? null,
        })),
        followUpDate: c.followUpDate ?? null,
        createdAt: c.createdAt,
    };
}

const isDuplicateKey = (err: unknown): boolean =>
    typeof err === "object" && err !== null && (err as { code?: unknown }).code === 11000;

const notFound = () => AppError.notFound("Consultation not found", { code: "CONSULTATION_NOT_FOUND" });

export async function createConsultation(
    actor: AuthUser,
    input: CreateConsultationInput,
    requestId?: string,
    now: Date = new Date(),
) {
    if (actor.role !== "doctor") throw AppError.forbidden(); // fail closed, whatever the router says

    // Ownership lives in the QUERY: another doctor's appointment simply doesn't exist for you.
    const appt = await AppointmentModel.findOne({ _id: input.appointmentId, doctorId: actor.id }).lean();
    if (!appt) throw AppError.notFound("Appointment not found", { code: "APPOINTMENT_NOT_FOUND" });

    if (appt.status === "completed") {
        throw AppError.conflict("This appointment already has a consultation", { code: "CONSULTATION_EXISTS" });
    }
    if (appt.status !== "booked") {
        throw AppError.conflict(`A ${appt.status} appointment cannot be consulted`, { code: "NOT_COMPLETABLE" });
    }

    // Not before it starts. Dates are zero-padded text, so string comparison is valid.
    const { date: today, minutes } = clinicNow(now);
    if (appt.date > today || (appt.date === today && toMinutes(appt.startTime) > minutes)) {
        throw AppError.conflict("This appointment has not started yet", { code: "APPOINTMENT_NOT_STARTED" });
    }

    if (input.followUpDate !== undefined && input.followUpDate <= appt.date) {
        throw AppError.badRequest("followUpDate must be after the appointment date", { code: "INVALID_FOLLOW_UP" });
    }

    // Step 1: the consultation. Its unique appointmentId index makes a double submit lose here.
    let created;
    try {
        created = await ConsultationModel.create({
            appointmentId: appt._id,
            doctorId: appt.doctorId,
            patientId: appt.patientId,
            date: appt.date,
            diagnosis: input.diagnosis,
            prescriptions: input.prescriptions,
            ...(input.symptoms !== undefined && { symptoms: input.symptoms }),
            ...(input.notes !== undefined && { notes: input.notes }),
            ...(input.treatmentPlan !== undefined && { treatmentPlan: input.treatmentPlan }),
            ...(input.followUpDate !== undefined && { followUpDate: input.followUpDate }),
        });
    } catch (err) {
        if (isDuplicateKey(err)) {
            throw AppError.conflict("This appointment already has a consultation", {
                code: "CONSULTATION_EXISTS",
                cause: err,
            });
        }
        throw err;
    }

    // Step 2: booked -> completed, conditional, so a concurrent cancel can't be overwritten.
    // No transaction here: if step 2 fails we compensate by deleting step 1 (see "still weak").
    const flipped = await AppointmentModel.findOneAndUpdate(
        { _id: appt._id, doctorId: actor.id, status: "booked" },
        { $set: { status: "completed" } },
        { returnDocument: "after", runValidators: true },
    ).lean();

    if (!flipped) {
        try {
            await ConsultationModel.deleteOne({ _id: created._id });
        } catch (err) {
            // Orphan consultation on a non-completed appointment: surface it loudly.
            logger.error({ err, consultationId: String(created._id) }, "consultation rollback failed");
        }
        throw AppError.conflict("Appointment was changed by someone else, reload and retry", {
            code: "NOT_COMPLETABLE",
        });
    }

    await recordAudit({
        actorId: actor.id,
        actorRole: actor.role,
        action: "consultation.create",
        subjectPatientId: String(appt.patientId),
        outcome: "allowed",
        view: "full",
        ...(requestId && { requestId }),
    });

    return toConsultation(created.toObject());
}

export async function getConsultation(actor: AuthUser, id: string, requestId?: string) {
    const c = await ConsultationModel.findById(id).lean();
    // Nothing to name in the audit row when the id doesn't exist, so no row is written.
    if (!c) throw notFound();

    const allowed =
        (actor.role === "patient" && String(c.patientId) === actor.id) ||
        (actor.role === "doctor" && String(c.doctorId) === actor.id); // authors only

    // Audit BEFORE answering, denied attempts included. If this throws, no data leaves.
    await recordAudit({
        actorId: actor.id,
        actorRole: actor.role,
        action: "consultation.read",
        subjectPatientId: String(c.patientId),
        outcome: allowed ? "allowed" : "denied",
        ...(allowed && { view: "full" as const }),
        ...(requestId && { requestId }),
    });

    if (!allowed) throw notFound(); // 404, not 403: don't confirm the id exists
    return toConsultation(c);
}

export async function listConsultations(
    actor: AuthUser,
    patientId: string,
    query: ListConsultationsQuery,
    requestId?: string,
) {
    // The scope IS the policy: a doctor only ever sees what they wrote.
    let scope: { patientId: string } | { patientId: string; doctorId: string } | null = null;
    if (actor.role === "patient" && actor.id === patientId) scope = { patientId };
    else if (actor.role === "doctor") scope = { patientId, doctorId: actor.id };

    await recordAudit({
        actorId: actor.id,
        actorRole: actor.role,
        action: "consultation.list",
        subjectPatientId: patientId,
        outcome: scope ? "allowed" : "denied",
        ...(scope && { view: "full" as const }),
        ...(requestId && { requestId }),
    });

    if (!scope) throw AppError.notFound("Patient not found", { code: "PATIENT_NOT_FOUND" });

    const { page, limit } = query;
    const [rows, total] = await Promise.all([
        ConsultationModel.find(scope)
            .sort({ createdAt: -1, _id: -1 })
            .skip((page - 1) * limit)
            .limit(limit)
            .lean(),
        ConsultationModel.countDocuments(scope),
    ]);

    return { items: rows.map(toConsultation), page, limit, total, totalPages: Math.ceil(total / limit) };
}
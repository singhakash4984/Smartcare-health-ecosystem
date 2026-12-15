import type { Types } from "mongoose";
import { AppError } from "../../utils/app-error.js";
import { clinicNow, toMinutes } from "../../utils/clinic-time.js";
import { logger } from "../../utils/logger.js";
import type { AuthUser } from "../../utils/tokens.js";
import { recordAudit } from "../audit/audit.service.js";
import { getFreeSlots } from "../doctors/slot.service.js";
import { notify } from "../notification/notification.service.js";
import { UserModel } from "../users/user.model.js";
import { AppointmentModel, type Appointment } from "./appointment.model.js";
import type {
    BookAppointmentInput,
    BookForPatientInput,
    ListAppointmentsQuery,
    ListMyAppointmentsQuery,
    RescheduleAppointmentInput,
} from "./appointment.schema.js";

type AppointmentRow = Appointment & { _id: Types.ObjectId };

function toAppointment(a: AppointmentRow) {
    return {
        id: a._id.toString(),
        doctorId: a.doctorId.toString(),
        patientId: a.patientId.toString(),
        date: a.date,
        startTime: a.startTime,
        endTime: a.endTime,
        status: a.status,
        reason: a.reason ?? null,
        cancelledAt: a.cancelledAt ?? null,
        rescheduledFrom: a.rescheduledFrom?.toString() ?? null,
        createdAt: a.createdAt,
    };
}

type DupKey = { code: 11000; keyPattern?: Record<string, number> };
const isDuplicateKey = (err: unknown): err is DupKey =>
    typeof err === "object" && err !== null && (err as { code?: unknown }).code === 11000;

const slotTaken = (cause?: unknown) =>
    AppError.conflict("This slot is no longer available", { code: "SLOT_UNAVAILABLE", cause });

const patientClash = (cause?: unknown) =>
    AppError.conflict("You already have an appointment at this time", { code: "PATIENT_SLOT_CLASH", cause });

// Best-effort: a failed notification must never fail (or undo) the action that already happened.
async function tryNotify(args: Parameters<typeof notify>[0]): Promise<void> {
    try {
        await notify(args);
    } catch (err) {
        logger.warn({ err, dedupeKey: args.dedupeKey }, "notification failed");
    }
}

// Staff view: no `reason` (free text that can hold health details), plus names so a
// reception screen needs no second round trip. Reception sees demographics, never clinical detail.
function toStaffAppointment(a: AppointmentRow, names: Map<string, string>) {
    return {
        id: a._id.toString(),
        doctorId: a.doctorId.toString(),
        doctorName: names.get(a.doctorId.toString()) ?? null,
        patientId: a.patientId.toString(),
        patientName: names.get(a.patientId.toString()) ?? null,
        date: a.date,
        startTime: a.startTime,
        endTime: a.endTime,
        status: a.status,
        rescheduledFrom: a.rescheduledFrom?.toString() ?? null,
        createdAt: a.createdAt,
    };
}

const isStaff = (actor: AuthUser) => actor.role === "receptionist" || actor.role === "admin";

// A staff member acting on a patient's appointment leaves an audit row. Awaited on purpose:
// an action that cannot be recorded is an action we want to hear about (500), not hide.
async function auditStaff(
    actor: AuthUser,
    action: "appointment.book.staff" | "appointment.reschedule.staff" | "appointment.cancel.staff",
    patientId: string,
) {
    await recordAudit({
        actorId: actor.id,
        actorRole: actor.role,
        action,
        subjectPatientId: patientId,
        outcome: "allowed",
    });
}

export async function bookAppointment(
    patientId: string,
    input: BookAppointmentInput,
    now: Date = new Date(),
) {
    const { doctorId, date, startTime, reason } = input;

    if (doctorId === patientId) {
        throw AppError.badRequest("You cannot book yourself", { code: "SELF_BOOKING" });
    }

    const [doctor, patient] = await Promise.all([
        UserModel.exists({ _id: doctorId, role: "doctor", isActive: true }),
        // A deactivated patient's access token stays valid for up to 15 minutes.
        UserModel.exists({ _id: patientId, role: "patient", isActive: true }),
    ]);
    if (!doctor) throw AppError.notFound("Doctor not found", { code: "DOCTOR_NOT_FOUND" });
    if (!patient) throw AppError.unauthorized("Account not found or disabled", { code: "ACCOUNT_DISABLED" });

    // Read-time guard. It makes the UX friendly; it does NOT prevent races.
    const { slots } = await getFreeSlots(doctorId, date, now);
    const slot = slots.find((s) => s.start === startTime);
    if (!slot) throw slotTaken();

    // Friendly pre-check for overlapping (not just identical) times. The patient unique index
    // below is what closes the race for identical starts.
    const clash = await AppointmentModel.exists({
        patientId,
        date,
        status: "booked",
        startTime: { $lt: slot.end },
        endTime: { $gt: slot.start },
    });
    if (clash) throw patientClash();

    try {
        const created = await AppointmentModel.create({
            doctorId,
            patientId,
            date,
            startTime: slot.start,
            endTime: slot.end,
            ...(reason !== undefined && { reason }),
        });

        await tryNotify({
            userId: doctorId,
            type: "appointment.booked",
            title: "New appointment",
            body: `A new appointment was booked on ${date} at ${slot.start}.`,
            ref: `appointment:${created._id}`,
            dedupeKey: `book:${created._id}`,
        });
        return toAppointment(created.toObject());
    } catch (err) {
        if (isDuplicateKey(err)) {
            // Which index fired decides what the user is told.
            throw err.keyPattern?.patientId ? patientClash(err) : slotTaken(err);
        }
        throw err;
    }
}

/**
 * Reception books for a patient. Same rules as a patient booking (schedule, window, lead time,
 * both double-booking guards): this only changes WHO may act and tells the patient about it.
 */
export async function bookForPatient(actor: AuthUser, input: BookForPatientInput, now: Date = new Date()) {
    if (actor.role !== "receptionist") throw AppError.forbidden(); // fail closed

    const { patientId, ...booking } = input;

    // Staff are not the patient: a bad patient id is a 404 for them, never the patient-facing 401.
    const patient = await UserModel.exists({ _id: patientId, role: "patient", isActive: true });
    if (!patient) throw AppError.notFound("Patient not found", { code: "PATIENT_NOT_FOUND" });

    const appointment = await bookAppointment(patientId, booking, now);

    await tryNotify({
        userId: patientId,
        type: "appointment.booked",
        title: "Appointment booked",
        body: `An appointment was booked for you on ${appointment.date} at ${appointment.startTime}.`,
        ref: `appointment:${appointment.id}`,
        dedupeKey: `book:${appointment.id}`,
    });
    await auditStaff(actor, "appointment.book.staff", patientId);

    return appointment;
}

export async function listMyAppointments(actor: AuthUser, query: ListMyAppointmentsQuery) {
    const { status, from, to, page, limit } = query;

    let scope: { patientId: string } | { doctorId: string };
    if (actor.role === "patient") scope = { patientId: actor.id };
    else if (actor.role === "doctor") scope = { doctorId: actor.id };
    else throw AppError.forbidden();

    const filter = {
        ...scope,
        ...(status && { status }),
        ...((from || to) && { date: { ...(from && { $gte: from }), ...(to && { $lte: to }) } }),
    };

    const [rows, total] = await Promise.all([
        AppointmentModel.find(filter)
            .sort({ date: -1, startTime: -1, _id: -1 })
            .skip((page - 1) * limit)
            .limit(limit)
            .lean(),
        AppointmentModel.countDocuments(filter),
    ]);

    return { items: rows.map(toAppointment), page, limit, total, totalPages: Math.ceil(total / limit) };
}

/** Clinic-wide list for reception and admin. Read-only, no `reason`, names included. */
export async function listAppointments(actor: AuthUser, query: ListAppointmentsQuery) {
    if (!isStaff(actor)) throw AppError.forbidden(); // fail closed

    const { status, doctorId, patientId, from, to, page, limit } = query;
    const filter = {
        ...(status && { status }),
        ...(doctorId && { doctorId }),
        ...(patientId && { patientId }),
        ...((from || to) && { date: { ...(from && { $gte: from }), ...(to && { $lte: to }) } }),
    };

    const [rows, total] = await Promise.all([
        AppointmentModel.find(filter)
            .sort({ date: -1, startTime: -1, _id: -1 })
            .skip((page - 1) * limit)
            .limit(limit)
            .lean(),
        AppointmentModel.countDocuments(filter),
    ]);

    // One query for every name on this page, not one per row. Only _id and name come back.
    const ids = [...new Set(rows.flatMap((r) => [String(r.doctorId), String(r.patientId)]))];
    const users = await UserModel.find({ _id: { $in: ids } }).select("name").lean();
    const names = new Map(users.map((u) => [String(u._id), u.name]));

    return {
        items: rows.map((r) => toStaffAppointment(r, names)),
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
    };
}

// Ownership lives in the QUERY: someone else's appointment simply doesn't exist for you (404).
function cancelScope(actor: AuthUser, id: string) {
    switch (actor.role) {
        case "admin":
        case "receptionist": // clinic-wide: reception coordinates every doctor's day
            return { _id: id };
        case "patient":
            return { _id: id, patientId: actor.id };
        case "doctor":
            return { _id: id, doctorId: actor.id };
        default:
            throw AppError.forbidden(); // fail closed for every other role, present or future
    }
}

export async function cancelAppointment(actor: AuthUser, id: string, now: Date = new Date()) {
    const scope = cancelScope(actor, id);

    const appt = await AppointmentModel.findOne(scope).lean();
    if (!appt) throw AppError.notFound("Appointment not found", { code: "APPOINTMENT_NOT_FOUND" });

    if (appt.status !== "booked") {
        throw AppError.conflict(`A ${appt.status} appointment cannot be cancelled`, {
            code: "NOT_CANCELLABLE",
        });
    }

    const { date: today, minutes } = clinicNow(now);
    if (appt.date < today || (appt.date === today && toMinutes(appt.startTime) <= minutes)) {
        throw AppError.conflict("This appointment has already started", { code: "APPOINTMENT_STARTED" });
    }

    // Scope AND status in the write: safety must not depend on schema flags staying immutable.
    const updated = await AppointmentModel.findOneAndUpdate(
        { ...scope, status: "booked" },
        { $set: { status: "cancelled", cancelledAt: now, cancelledBy: actor.id } },
        { returnDocument: "after", runValidators: true },
    ).lean();
    if (!updated) {
        throw AppError.conflict("Appointment was changed by someone else, reload and retry", {
            code: "NOT_CANCELLABLE",
        });
    }

    // Tell the other party (an admin cancel tells both). Generic text: no reason, no clinical data.
    const recipients =
        actor.id === String(updated.patientId)
            ? [String(updated.doctorId)]
            : actor.id === String(updated.doctorId)
              ? [String(updated.patientId)]
              : [String(updated.patientId), String(updated.doctorId)];
    for (const userId of recipients) {
        await tryNotify({
            userId,
            type: "appointment.cancelled",
            title: "Appointment cancelled",
            body: `The appointment on ${updated.date} at ${updated.startTime} was cancelled.`,
            ref: `appointment:${updated._id}`,
            dedupeKey: `cancel:${updated._id}`,
        });
    }

    if (isStaff(actor)) await auditStaff(actor, "appointment.cancel.staff", String(updated.patientId));

    return toAppointment(updated);
}

export async function rescheduleAppointment(
    actor: AuthUser,
    id: string,
    input: RescheduleAppointmentInput,
    now: Date = new Date(),
) {
    // Patients move their own; reception moves anyone's. Every other role fails closed.
    if (actor.role !== "patient" && actor.role !== "receptionist") throw AppError.forbidden();
    const byStaff = actor.role === "receptionist";

    // Ownership lives in the QUERY: a patient's filter carries their own id.
    const old = await AppointmentModel.findOne(byStaff ? { _id: id } : { _id: id, patientId: actor.id }).lean();
    if (!old) throw AppError.notFound("Appointment not found", { code: "APPOINTMENT_NOT_FOUND" });

    if (old.status !== "booked") {
        throw AppError.conflict(`A ${old.status} appointment cannot be rescheduled`, {
            code: "NOT_RESCHEDULABLE",
        });
    }
    const { date: today, minutes } = clinicNow(now);
    if (old.date < today || (old.date === today && toMinutes(old.startTime) <= minutes)) {
        throw AppError.conflict("This appointment has already started", { code: "APPOINTMENT_STARTED" });
    }
    if (input.date === old.date && input.startTime === old.startTime) {
        throw AppError.badRequest("Choose a different time", { code: "SAME_SLOT" });
    }

    const patientId = String(old.patientId); // the PATIENT's id, whoever is acting
    const patient = await UserModel.exists({ _id: patientId, role: "patient", isActive: true });
    if (!patient) {
        throw byStaff
            ? AppError.notFound("Patient not found", { code: "PATIENT_NOT_FOUND" })
            : AppError.unauthorized("Account not found or disabled", { code: "ACCOUNT_DISABLED" });
    }

    // Same doctor only. getFreeSlots also enforces the booking window and the schedule.
    const { slots } = await getFreeSlots(String(old.doctorId), input.date, now);
    const slot = slots.find((s) => s.start === input.startTime);
    if (!slot) throw slotTaken();

    // Friendly overlap pre-check, excluding the appointment being moved.
    const clash = await AppointmentModel.exists({
        _id: { $ne: old._id },
        patientId,
        date: input.date,
        status: "booked",
        startTime: { $lt: slot.end },
        endTime: { $gt: slot.start },
    });
    if (clash) throw patientClash();

    // Step 1: claim the new slot. The unique indexes make a concurrent booker lose HERE.
    let created;
    try {
        created = await AppointmentModel.create({
            doctorId: old.doctorId,
            patientId: old.patientId,
            date: input.date,
            startTime: slot.start,
            endTime: slot.end,
            rescheduledFrom: old._id,
            ...(old.reason !== undefined && { reason: old.reason }),
        });
    } catch (err) {
        if (isDuplicateKey(err)) throw err.keyPattern?.patientId ? patientClash(err) : slotTaken(err);
        throw err;
    }

    // Step 2: release the old slot, conditionally, so a concurrent cancel can't be overwritten.
    const released = await AppointmentModel.findOneAndUpdate(
        { _id: old._id, patientId: old.patientId, status: "booked" },
        { $set: { status: "cancelled", cancelledAt: now, cancelledBy: actor.id, rescheduledTo: created._id } },
        { returnDocument: "after", runValidators: true },
    ).lean();

    if (!released) {
        try {
            await AppointmentModel.deleteOne({ _id: created._id }); // undo step 1
        } catch (err) {
            // Two booked appointments for one patient: surface it for reconciliation.
            logger.error({ err, appointmentId: String(created._id) }, "reschedule rollback failed");
        }
        throw AppError.conflict("Appointment was changed by someone else, reload and retry", {
            code: "NOT_RESCHEDULABLE",
        });
    }

    await tryNotify({
        userId: String(old.doctorId),
        type: "appointment.cancelled",
        title: "Appointment moved",
        body: `An appointment on ${old.date} at ${old.startTime} was moved to ${input.date} at ${slot.start}.`,
        ref: `appointment:${created._id}`,
        dedupeKey: `resched:${created._id}`,
    });
    if (byStaff) {
        // The patient did not ask for this move, so they hear about it.
        await tryNotify({
            userId: patientId,
            type: "appointment.booked",
            title: "Appointment moved",
            body: `Your appointment on ${old.date} at ${old.startTime} was moved to ${input.date} at ${slot.start}.`,
            ref: `appointment:${created._id}`,
            dedupeKey: `resched:${created._id}`,
        });
        await auditStaff(actor, "appointment.reschedule.staff", patientId);
    }

    return toAppointment(created.toObject());
}
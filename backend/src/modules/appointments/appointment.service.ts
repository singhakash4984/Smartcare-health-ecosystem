import type { Types } from "mongoose";
import { AppError } from "../../utils/app-error.js";
import { clinicNow, toMinutes } from "../../utils/clinic-time.js";
import type { AuthUser } from "../../utils/tokens.js";
import { getFreeSlots } from "../doctors/slot.service.js";
import { UserModel } from "../users/user.model.js";
import { AppointmentModel, type Appointment } from "./appointment.model.js";
import type { BookAppointmentInput, ListMyAppointmentsQuery } from "./appointment.schema.js";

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
        return toAppointment(created.toObject());
    } catch (err) {
        if (isDuplicateKey(err)) {
            // Which index fired decides what the user is told.
            throw err.keyPattern?.patientId ? patientClash(err) : slotTaken(err);
        }
        throw err;
    }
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

// Ownership lives in the QUERY: someone else's appointment simply doesn't exist for you (404).
function cancelScope(actor: AuthUser, id: string) {
    switch (actor.role) {
        case "admin":
            return { _id: id };
        case "patient":
            return { _id: id, patientId: actor.id };
        case "doctor":
            return { _id: id, doctorId: actor.id }; // your original compared actor.id to "doctor"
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

    return toAppointment(updated);
}
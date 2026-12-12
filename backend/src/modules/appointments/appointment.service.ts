import type { Types } from "mongoose";
import { AppError } from "../../utils/app-error.js";
import { clinicNow, toMinutes } from "../../utils/clinic-time.js";
import type { AuthUser } from "../../utils/tokens.js";
import { getFreeSlots } from "../doctors/slot.service.js";
import { UserModel } from "../users/user.model.js";
import type { Appointment } from "./appointment.model.js";
import { AppointmentModel } from "./appointment.model.js";
import type { bookAppointmentInput, ListMyAppointmentsQuery } from "./appointment.schema.js";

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

const isDublicateKey = (err: unknown): boolean => 
    typeof err === "object" && err !== null && (err as { code?: unknown }).code === 11000;

const slotTaken = (cause?: unknown) => 
    AppError.conflict("This slot is no longer available", { code: "SLOT_UNAVAILABLE", cause });

export async function bookAppointment(
    patientId: string,
    input: bookAppointmentInput,
    now: Date = new Date(),
) {
    const { doctorId, date, startTime, reason } = input;

    if (doctorId === patientId) throw AppError.badRequest("You cannot book yourself", { code: "SELF_BOOKING"});

    const doctor = await UserModel.exists({ _id: doctorId, role: "doctor", isActive: true });
    if (!doctor) throw AppError.notFound("Doctor not found", { code: "DOCTOR_NOT_FOUND" });

    const { slots } = await getFreeSlots(doctorId, date, now);
    const slot = slots.find((s) => s.start === startTime);
    if (!slot) throw slotTaken();

    const clash = await AppointmentModel.exists({
        patientId,
        date,
        status: "booked",
        startTime: { $lt: slot.end },
        endTime: { $gt: slot.start },
    });
    if (clash) {
        throw AppError.conflict("You already have an appointment at this time", {
            code: "PATIENT_SLOT_CLASH",
        });
    }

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
    }   catch (err) {
        if (isDublicateKey(err)) throw slotTaken(err);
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
    return {
        items: rows.map(toAppointment),
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
    };
}

export async function cancelAppointment(actor: AuthUser, id: string, now: Date = new Date()) {
    const scope = 
        actor.role === "admin"
        ? { _id: id }
        : actor.role === "patient"
            ? { _id: id, patientId: actor.id }
            : actor.id === "doctor"
            ?  { _id: id, doctorId: actor.id }
            : null;
        if (!scope) throw AppError.forbidden();
        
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

        const updated = await AppointmentModel.findOneAndUpdate(
            { _id: id, status: "booked" },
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
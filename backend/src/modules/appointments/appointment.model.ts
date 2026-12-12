import { model, Schema, type InferSchemaType } from "mongoose";
import { DATE_RE, TIME_RE } from "../../utils/clinic-time.js";
import { APPOINTMENT_STATUSES, REASON_MAX_LENGTH } from "./appointment.constants.js";

// date and times are clinic-local TEXT ("YYYY-MM-DD", "HH:mm", Asia/Kolkata), never Date objects:
// an appointment is "10:00 on that day at the clinic", not an instant, so no timezone can shift it.
const appointmentSchema = new Schema(
    {
        doctorId: { type: Schema.Types.ObjectId, ref: "User", required: true, immutable: true },
        patientId: { type: Schema.Types.ObjectId, ref: "User", required: true, immutable: true },
        date: { type: String, required: true, immutable: true, match: DATE_RE },
        startTime: { type: String, required: true, immutable: true, match: TIME_RE },
        endTime: { type: String, required: true, immutable: true, match: TIME_RE },
        status: { type: String, enum: APPOINTMENT_STATUSES, default: "booked", required: true },
        reason: { type: String, trim: true, maxlength: REASON_MAX_LENGTH },
        cancelledAt: { type: Date },
        cancelledBy: { type: Schema.Types.ObjectId, ref: "User" },
    },
    { timestamps: true, strict: "throw" },
);

// With autoIndex off in production these exist only after `npm run sync:indexes`.

// THE double-booking guard. Partial: a cancelled slot can be booked again.
// Its { doctorId, date } prefix also serves the free-slot query in slot.service.ts.
appointmentSchema.index(
    { doctorId: 1, date: 1, startTime: 1 },
    { unique: true, partialFilterExpression: { status: "booked" } },
);
// "My appointments" for patients and doctors (sorted newest first, all statuses).
appointmentSchema.index({ patientId: 1, date: -1, startTime: -1 });
appointmentSchema.index({ doctorId: 1, date: -1, startTime: -1 });

export type Appointment = InferSchemaType<typeof appointmentSchema>;
export const AppointmentModel = model("Appointment", appointmentSchema);
import { model, Schema, type InferSchemaType } from "mongoose";
import { isRealDate, TIME_RE } from "../../utils/clinic-time.js";
import { APPOINTMENT_STATUSES, REASON_MAX_LENGTH } from "./appointment.constants.js";

// date and times are clinic-local TEXT ("YYYY-MM-DD", "HH:mm", Asia/Kolkata), never Dates:
// an appointment is "10:00 on that day at the clinic", not an instant, so no timezone can shift it.
const appointmentSchema = new Schema(
    {
        doctorId: { type: Schema.Types.ObjectId, ref: "User", required: true, immutable: true },
        patientId: { type: Schema.Types.ObjectId, ref: "User", required: true, immutable: true },
        date: {
            type: String,
            required: true,
            immutable: true,
            // isRealDate also rejects 2026-02-30, which a bare regex accepts.
            validate: { validator: isRealDate, message: "date must be a real YYYY-MM-DD day" },
        },
        startTime: { type: String, required: true, immutable: true, match: TIME_RE },
        endTime: { type: String, required: true, immutable: true, match: TIME_RE },
        status: { type: String, enum: APPOINTMENT_STATUSES, default: "booked", required: true },
        reason: { type: String, trim: true, maxlength: REASON_MAX_LENGTH },
        cancelledAt: { type: Date },
        cancelledBy: { type: Schema.Types.ObjectId, ref: "User" },
        // Reschedule chain: set on the NEW appointment / on the OLD one, so it is traceable.
        rescheduledFrom: { type: Schema.Types.ObjectId, ref: "Appointment", immutable: true },
        rescheduledTo: { type: Schema.Types.ObjectId, ref: "Appointment" },
    },
    { timestamps: true, strict: "throw" },
);

// "HH:mm" strings compare correctly because TIME_RE guarantees zero-padded 24h form.
// Runs on create() and save() only. insertMany and update operations bypass document hooks.
appointmentSchema.pre("validate", function () {
    if (this.startTime && this.endTime && this.endTime <= this.startTime) {
        this.invalidate("endTime", "endTime must be after startTime");
    }
});

// With autoIndex off in production, NONE of these exist until sync-indexes runs.

// Doctor side: THE double-booking guard. Partial, so a cancelled slot can be booked again.
// Its { doctorId, date } prefix also serves the free-slot query in slot.service.ts.
appointmentSchema.index(
    { doctorId: 1, date: 1, startTime: 1 },
    { unique: true, partialFilterExpression: { status: "booked" } },
);
// Patient side: one place at a time. If duplicates already exist, createIndexes fails: dedupe first.
appointmentSchema.index(
    { patientId: 1, date: 1, startTime: 1 },
    { unique: true, partialFilterExpression: { status: "booked" } },
);
// Listings. `_id` is in the key so the sort needs no blocking in-memory sort stage.
appointmentSchema.index({ patientId: 1, date: -1, startTime: -1, _id: -1 });
appointmentSchema.index({ doctorId: 1, date: -1, startTime: -1, _id: -1 });
// resolveAccess: "does this doctor have a treating relationship with this patient?"
appointmentSchema.index({ doctorId: 1, patientId: 1, status: 1 });

export type Appointment = InferSchemaType<typeof appointmentSchema>;
export const AppointmentModel = model("Appointment", appointmentSchema);
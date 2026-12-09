import { model, Schema, type InferSchemaType } from "mongoose";

export const APPOINTMENT_STATUSES = ["booked", "cancelled", "completed"] as const;

const appointmentSchema = new Schema(
    {
        doctorId: { type: Schema.Types.ObjectId, ref: "User", required: true },
        patientId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
        date: { type: String, required: true },
        startTime: { type: String, required: true },
        endTime: { type: String, required: true },
        status: { type: String, enum: APPOINTMENT_STATUSES, default: "booked", required: true },
        reason: { type: String, trim: true, maxlength: 500 },
    },
    { timestamps: true },
);

appointmentSchema.index(
    { doctorId: 1, date: 1, startTime: 1 },
    { unique: true, partialFilterExpression: { status: "booked" } },
);

export type Appointment = InferSchemaType<typeof appointmentSchema>;
export const AppointmentModel = model("Appointment", appointmentSchema);
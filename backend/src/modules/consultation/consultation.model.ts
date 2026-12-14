import { model, Schema, type InferSchemaType } from "mongoose";
import { isRealDate } from "../../utils/clinic-time.js";
import { LIMITS, MAX_PRESCRIPTIONS } from "./consultation.constants.js";

const prescriptionSchema = new Schema(
    {
        medicine: { type: String, required: true, trim: true, minlength: 1, maxlength: LIMITS.medicine },
        dosage: { type: String, required: true, trim: true, minlength: 1, maxlength: LIMITS.dosage },
        frequency: { type: String, required: true, trim: true, minlength: 1, maxlength: LIMITS.frequency },
        durationDays: {
            type: Number,
            required: true,
            min: 1,
            max: LIMITS.maxDurationDays,
            validate: { validator: Number.isInteger, message: "durationDays must be a whole number" },
        },
        instructions: { type: String, trim: true, maxlength: LIMITS.instructions },
    },
    { _id: false },
);

// Doctor, patient and date are copied from the appointment by the service, never from the client.
const consultationSchema = new Schema(
    {
        appointmentId: { type: Schema.Types.ObjectId, ref: "Appointment", required: true, immutable: true },
        doctorId: { type: Schema.Types.ObjectId, ref: "User", required: true, immutable: true },
        patientId: { type: Schema.Types.ObjectId, ref: "User", required: true, immutable: true },
        date: {
            type: String,
            required: true,
            immutable: true,
            validate: { validator: isRealDate, message: "date must be a real YYYY-MM-DD day" },
        },
        symptoms: { type: String, trim: true, maxlength: LIMITS.symptoms },
        diagnosis: { type: String, required: true, trim: true, minlength: 1, maxlength: LIMITS.diagnosis },
        notes: { type: String, trim: true, maxlength: LIMITS.notes },
        treatmentPlan: { type: String, trim: true, maxlength: LIMITS.treatmentPlan },
        prescriptions: {
            type: [prescriptionSchema],
            default: [],
            validate: { validator: (a: unknown[]) => a.length <= MAX_PRESCRIPTIONS, message: "too many items" },
        },
        followUpDate: {
            type: String,
            validate: { validator: isRealDate, message: "followUpDate must be a real YYYY-MM-DD day" },
        },
    },
    // Clinical records are not edited in place. Corrections will be addenda (a later module).
    { timestamps: true, strict: "throw" },
);

// With autoIndex off in production these exist only after sync:indexes runs.

// One consultation per appointment. This is also the guard against a double-submitted form.
consultationSchema.index({ appointmentId: 1 }, { unique: true });
// Patient history, newest first. `_id` in the key so the sort needs no blocking sort stage.
consultationSchema.index({ patientId: 1, createdAt: -1, _id: -1 });
// A doctor's own history for one patient.
consultationSchema.index({ doctorId: 1, patientId: 1, createdAt: -1, _id: -1 });
consultationSchema.index({ followUpDate: 1 }, { partialFilterExpression: { followUpDate: { $exists: true } } });

export type Consultation = InferSchemaType<typeof consultationSchema>;
export const ConsultationModel = model("Consultation", consultationSchema);
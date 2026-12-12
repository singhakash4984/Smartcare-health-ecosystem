import { model, Schema, type InferSchemaType } from "mongoose";

// Append-only record of WHO touched WHICH patient and what the system decided.
// It never stores the data itself: an audit log full of PHI is a second breach target.
const auditLogSchema = new Schema(
    {
        actorId: { type: Schema.Types.ObjectId, ref: "User", required: true, immutable: true },
        actorRole: { type: String, required: true, immutable: true },
        action: { type: String, required: true, immutable: true, maxlength: 60 },
        subjectPatientId: { type: Schema.Types.ObjectId, ref: "User", required: true, immutable: true },
        outcome: { type: String, enum: ["allowed", "denied"], required: true, immutable: true },
        view: { type: String, enum: ["full", "demographics"], immutable: true },
        requestId: { type: String, maxlength: 64, immutable: true },
    },
    { timestamps: { createdAt: true, updatedAt: false }, strict: "throw" },
);

// "Who accessed this patient?" (the question a patient or regulator asks)
auditLogSchema.index({ subjectPatientId: 1, createdAt: -1 });
// "What did this staff member look at?" (the question an investigation asks)
auditLogSchema.index({ actorId: 1, createdAt: -1 });

export type AuditLog = InferSchemaType<typeof auditLogSchema>;
export const AuditLogModel = model("AuditLog", auditLogSchema);
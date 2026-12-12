import { model, Schema, type InferSchemaType } from "mongoose";
import { AUDIT_ACTIONS, AUDIT_OUTCOMES, AUDIT_VIEWS } from "./audit.constants.js";

// Append-only record of WHO touched WHICH patient and what the system decided.
// It never stores the data itself: an audit log full of PHI is a second breach target.
const auditLogSchema = new Schema(
    {
        actorId: { type: Schema.Types.ObjectId, ref: "User", required: true, immutable: true },
        actorRole: { type: String, required: true, immutable: true },
        action: { type: String, enum: AUDIT_ACTIONS, required: true, immutable: true },
        // Optional only because an admin's "audit.read" may not name a patient.
        subjectPatientId: { type: Schema.Types.ObjectId, ref: "User", immutable: true },
        outcome: { type: String, enum: AUDIT_OUTCOMES, required: true, immutable: true },
        view: { type: String, enum: AUDIT_VIEWS, immutable: true },
        requestId: { type: String, maxlength: 64, immutable: true },
    },
    { timestamps: { createdAt: true, updatedAt: false }, strict: "throw" },
);

// Append-only at the application layer. This does NOT stop a direct DB connection or
// Model.collection.*: the real control is a DB user without update/delete on this collection.
const FORBIDDEN_OPS = [
    "updateOne",
    "updateMany",
    "findOneAndUpdate",
    "findOneAndReplace",
    "replaceOne",
    "deleteOne",
    "deleteMany",
    "findOneAndDelete",
] as const;
for (const op of FORBIDDEN_OPS) {
    auditLogSchema.pre(op, function () {
        throw new Error(`AuditLog is append-only: ${op} is not allowed`);
    });
}

// With autoIndex off in production these exist only after sync:indexes runs.
// `_id` is in every key so keyset pagination needs no blocking sort stage.
// "Who accessed this patient?" (patient and regulator question)
auditLogSchema.index({ subjectPatientId: 1, createdAt: -1, _id: -1 });
// "What did this staff member look at?" (investigation question)
auditLogSchema.index({ actorId: 1, createdAt: -1, _id: -1 });

export type AuditLog = InferSchemaType<typeof auditLogSchema>;
export const AuditLogModel = model("AuditLog", auditLogSchema);
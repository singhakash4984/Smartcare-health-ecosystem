import { model, Schema, type InferSchemaType } from "mongoose";
import { LAB_STATUSES, LIMITS, MAX_RESULT_ITEMS, RESULT_FLAGS } from "./lab.constants.js";

const resultItemSchema = new Schema(
    {
        parameter: { type: String, required: true, trim: true, minlength: 1, maxlength: LIMITS.parameter },
        value: { type: String, required: true, trim: true, minlength: 1, maxlength: LIMITS.value },
        unit: { type: String, trim: true, maxlength: LIMITS.unit },
        referenceRange: { type: String, trim: true, maxlength: LIMITS.referenceRange },
        flag: { type: String, enum: RESULT_FLAGS },
    },
    { _id: false },
);

// doctorId and patientId are copied from the consultation by the service, never from the client.
const labOrderSchema = new Schema(
    {
        consultationId: { type: Schema.Types.ObjectId, ref: "Consultation", required: true, immutable: true },
        doctorId: { type: Schema.Types.ObjectId, ref: "User", required: true, immutable: true },
        patientId: { type: Schema.Types.ObjectId, ref: "User", required: true, immutable: true },
        testName: { type: String, required: true, trim: true, minlength: 2, maxlength: LIMITS.testName, immutable: true },
        testNameLower: { type: String, required: true, immutable: true },
        notes: { type: String, trim: true, maxlength: LIMITS.notes, immutable: true },
        status: { type: String, enum: LAB_STATUSES, default: "ordered", required: true },
        sampleCollectedAt: { type: Date },
        collectedBy: { type: Schema.Types.ObjectId, ref: "User" },
        completedAt: { type: Date },
        enteredBy: { type: Schema.Types.ObjectId, ref: "User" },
        results: {
            type: [resultItemSchema],
            default: [],
            validate: { validator: (a: unknown[]) => a.length <= MAX_RESULT_ITEMS, message: "too many items" },
        },
        summary: { type: String, trim: true, maxlength: LIMITS.summary },
    },
    { timestamps: true, strict: "throw" },
);

// With autoIndex off in production these exist only after sync:indexes runs.
// The same test cannot be ordered twice on one consultation (double-click guard).
labOrderSchema.index({ consultationId: 1, testNameLower: 1 }, { unique: true });
// The lab queue: oldest pending first. `_id` in the key so the sort needs no blocking sort stage.
labOrderSchema.index({ status: 1, createdAt: 1, _id: 1 });
labOrderSchema.index({ patientId: 1, createdAt: -1, _id: -1 });
labOrderSchema.index({ doctorId: 1, createdAt: -1, _id: -1 });

export type LabOrder = InferSchemaType<typeof labOrderSchema>;
export const LabOrderModel = model("LabOrder", labOrderSchema);
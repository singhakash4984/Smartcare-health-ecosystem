import { model, Schema, type InferSchemaType } from "mongoose";
import { MAX_DISPENSE, MAX_STOCK, MEDICINE_UNITS } from "./pharmacy.constants.js";

const wholeNumber = { validator: Number.isInteger, message: "{PATH} must be a whole number" };

const medicineSchema = new Schema(
    {
        name: { type: String, required: true, trim: true, minlength: 2, maxlength: 100 },
        // Lowercased copy, set by the service. Unique, and the anchored-prefix search runs on it.
        nameLower: { type: String, required: true, immutable: true },
        unit: { type: String, enum: MEDICINE_UNITS, required: true },
        stock: { type: Number, required: true, min: 0, max: MAX_STOCK, default: 0, validate: wholeNumber },
        reorderLevel: { type: Number, required: true, min: 0, max: MAX_STOCK, default: 0, validate: wholeNumber },
        pricePaise: { type: Number, required: true, min: 0, max: 100_000_000, validate: wholeNumber },
        isActive: { type: Boolean, default: true },
    },
    { timestamps: true, strict: "throw" },
);

// With autoIndex off in production these exist only after sync:indexes runs.
medicineSchema.index({ nameLower: 1 }, { unique: true });
medicineSchema.index({ isActive: 1, nameLower: 1, _id: 1 }); // catalogue listing, stable paging

// One row per prescription line, ever. This is the double-dispense guard.
const dispenseSchema = new Schema(
    {
        consultationId: { type: Schema.Types.ObjectId, ref: "Consultation", required: true, immutable: true },
        itemIndex: { type: Number, required: true, min: 0, max: 19, immutable: true, validate: wholeNumber },
        patientId: { type: Schema.Types.ObjectId, ref: "User", required: true, immutable: true },
        medicineId: { type: Schema.Types.ObjectId, ref: "Medicine", required: true, immutable: true },
        quantity: { type: Number, required: true, min: 1, max: MAX_DISPENSE, immutable: true, validate: wholeNumber },
        dispensedBy: { type: Schema.Types.ObjectId, ref: "User", required: true, immutable: true },
    },
    { timestamps: { createdAt: true, updatedAt: false }, strict: "throw" },
);

dispenseSchema.index({ consultationId: 1, itemIndex: 1 }, { unique: true });
dispenseSchema.index({ patientId: 1, createdAt: -1, _id: -1 });

export type Medicine = InferSchemaType<typeof medicineSchema>;
export type Dispense = InferSchemaType<typeof dispenseSchema>;
export const MedicineModel = model("Medicine", medicineSchema);
export const DispenseModel = model("Dispense", dispenseSchema);
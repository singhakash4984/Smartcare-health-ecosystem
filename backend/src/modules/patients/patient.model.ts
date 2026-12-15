import { model, Schema, type InferSchemaType } from "mongoose";
import { isRealDate } from "../../utils/clinic-time.js";
import {
    BLOOD_GROUPS,
    GENDERS,
    MAX_LIST_ITEM_LENGTH,
    MAX_LIST_ITEMS,
    PHONE_RE,
    PINCODE_RE,
} from "./patient.constants.js";

const shortList = {
    type: [{ type: String, trim: true, minlength: 1, maxlength: MAX_LIST_ITEM_LENGTH }],
    default: [],
    validate: { validator: (a: unknown[]) => a.length <= MAX_LIST_ITEMS, message: "too many items" },
};

const addressSchema = new Schema(
    {
        line1: { type: String, required: true, trim: true, maxlength: 120 },
        city: { type: String, required: true, trim: true, maxlength: 60 },
        state: { type: String, required: true, trim: true, maxlength: 60 },
        pincode: { type: String, required: true, match: PINCODE_RE },
    },
    { _id: false },
);

const emergencyContactSchema = new Schema(
    {
        name: { type: String, required: true, trim: true, maxlength: 60 },
        phone: { type: String, required: true, match: PHONE_RE },
        relation: { type: String, required: true, trim: true, maxlength: 30 },
    },
    { _id: false },
);

const patientProfileSchema = new Schema(
    {
        userId: { type: Schema.Types.ObjectId, ref: "User", required: true, immutable: true },
        // Clinic-local calendar day as text, like appointments. A birthday is not an instant.
        dateOfBirth: {
            type: String,
            required: true,
            validate: { validator: isRealDate, message: "dateOfBirth must be a real YYYY-MM-DD day" },
        },
        gender: { type: String, enum: GENDERS, required: true },
        phone: { type: String, required: true, match: PHONE_RE },
        bloodGroup: { type: String, enum: BLOOD_GROUPS },
        allergies: shortList,
        chronicConditions: shortList,
        address: addressSchema,
        emergencyContact: emergencyContactSchema,
    },
    { timestamps: true, strict: "throw" },
);

// With autoIndex off in production this exists only after sync:indexes runs.
// One profile per user, and the upsert-race guard.
patientProfileSchema.index({ userId: 1 }, { unique: true });

export type PatientProfile = InferSchemaType<typeof patientProfileSchema>;
export const PatientProfileModel = model("PatientProfile", patientProfileSchema);
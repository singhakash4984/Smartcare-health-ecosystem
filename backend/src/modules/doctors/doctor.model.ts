import { model, Schema, type InferSchemaType } from "mongoose";
import { DEPARTMENTS } from "./doctor.constants.js"; // the single definition

// Zod guards the HTTP door. The model guards every other way in (scripts, imports, services).
const wholeNumber = {
    validator: Number.isInteger,
    message: "{PATH} must be a whole number",
};

const doctorProfileSchema = new Schema(
    {
        // immutable: a profile can never be re-pointed at another user.
        userId: { type: Schema.Types.ObjectId, ref: "User", required: true, immutable: true },
        department: { type: String, enum: DEPARTMENTS, required: true },
        specialization: { type: String, required: true, trim: true, minlength: 2, maxlength: 80 },
        experienceYears: { type: Number, required: true, min: 0, max: 60, validate: wholeNumber },
        // Whole rupees, matching upsertProfileSchema.
        consultationFee: { type: Number, required: true, min: 0, max: 100_000, validate: wholeNumber },
        bio: { type: String, trim: true, maxlength: 1000 },
    },
    // "throw": a misspelled field fails loudly instead of being silently dropped.
    { timestamps: true, strict: "throw" },
);

// All indexes in one place, so they're auditable. With autoIndex off in production,
// NONE of these exist until a deploy step creates them (see sync script below).
doctorProfileSchema.index({ userId: 1 }, { unique: true }); // one profile per user, upsert-race guard
doctorProfileSchema.index({ department: 1, experienceYears: -1, _id: 1 }); // filtered, stable listing
doctorProfileSchema.index({ experienceYears: -1, _id: 1 }); // unfiltered listing (a department-prefixed index can't serve it)

export type DoctorProfile = InferSchemaType<typeof doctorProfileSchema>;
export const DoctorProfileModel = model("DoctorProfile", doctorProfileSchema);
import { model, Schema, type InferSchemaType } from "mongoose";

export const DEPARTMENTS = [
    "general-medicine",
    "cardiology",
    "dermatology",
    "orthopedics",
    "pediatrics",
    "gynecology",
    "neurology",
    "ent",
    "ophthalmology",
    "psychiatry",
]   as const;

const doctorProfileSchema = new Schema(
    {
        userId: { type: Schema.Types.ObjectId, ref: "User", required: true, unique: true },
        department: { type: String, enum: DEPARTMENTS, required: true, index: true },
        specialization: { type: String, required: true, trim: true },
        experienceYears: { type: Number, required: true, min: 0, max: 60 },
        consultationFee: { type: Number, required: true, min: 0 },
        bio: {type: String, trim: true, maxLength: 1000 },
    },
    { timestamps: true },
);

export type DoctorProfile = InferSchemaType<typeof doctorProfileSchema>;
export const DoctorProfileModel = model("DoctorProfile", doctorProfileSchema);
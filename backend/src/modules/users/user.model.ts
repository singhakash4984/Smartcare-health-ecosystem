import { model, Schema, type InferSchemaType } from "mongoose";

export const ROLES = ["patient", "doctor", "receptionist", "lab", "pharmacist", "admin"] as const;

const userSchema = new Schema(
    {
        name: { type: String, required: true, trim: true},
        email: { type: String, required: true, unique: true, lowercase: true, trim: true },
        passwordHash: { type: String, required: true, select: false },
        role: { type: String, enum: ROLES, default: "patient", required: true },
        isActive: { type: Boolean, default: true },
    },
    { timestamps: true },
);

export type User = InferSchemaType<typeof userSchema>;
export const UserModel = model("User", userSchema);
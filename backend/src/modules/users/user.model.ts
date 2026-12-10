import { model, Schema, type InferSchemaType } from "mongoose";
import { ROLES } from "./user.constants.js";

const userSchema = new Schema(
    {
        name: { type: String, required: true, trim: true, minlength: 2, maxlength: 60 },
        email: { type: String, required: true, lowercase: true, trim: true, maxlength: 254 },
        passwordHash: { type: String, required: true, select: false },
        // No default on purpose: a missing role must fail loudly, never silently become "patient".
        role: { type: String, enum: ROLES, required: true },
        isActive: { type: Boolean, default: true },
    },
    { timestamps: true, strict: "throw" },
);

// With autoIndex off in production, NONE of these exist until sync-indexes runs.
// The email index is the ONLY thing that prevents duplicate accounts.
userSchema.index({ email: 1 }, { unique: true });
userSchema.index({ role: 1, createdAt: -1, _id: 1 });
userSchema.index({ createdAt: -1, _id: 1 });

export type User = InferSchemaType<typeof userSchema>;
export const UserModel = model("User", userSchema);
import { model, Schema, type InferSchemaType } from "mongoose";
import { NOTIFICATION_TYPES } from "./notification.constants.js";

const notificationSchema = new Schema(
    {
        userId: { type: Schema.Types.ObjectId, ref: "User", required: true, immutable: true },
        type: { type: String, enum: NOTIFICATION_TYPES, required: true, immutable: true },
        // Generic text only. Never diagnoses, values or medicine names.
        title: { type: String, required: true, trim: true, maxlength: 100, immutable: true },
        body: { type: String, required: true, trim: true, maxlength: 300, immutable: true },
        // Points at the thing (e.g. "appointment:<id>"). The client fetches it through its own access checks.
        ref: { type: String, maxlength: 60, immutable: true },
        dedupeKey: { type: String, required: true, maxlength: 120, immutable: true },
        readAt: { type: Date },
    },
    { timestamps: { createdAt: true, updatedAt: false }, strict: "throw" },
);

// With autoIndex off in production these exist only after sync:indexes runs.
// The idempotency guard: the same event can notify the same user exactly once.
notificationSchema.index({ userId: 1, dedupeKey: 1 }, { unique: true });
notificationSchema.index({ userId: 1, createdAt: -1, _id: -1 });
// Housekeeping: notifications expire after 90 days.
notificationSchema.index({ createdAt: 1 }, { expireAfterSeconds: 90 * 24 * 3600 });

export type Notification = InferSchemaType<typeof notificationSchema>;
export const NotificationModel = model("Notification", notificationSchema);
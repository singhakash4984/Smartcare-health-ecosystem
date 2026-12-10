import { model, Schema } from "mongoose";

const refreshSessionSchema = new Schema(
    {
        jti: { type: String, required: true, immutable: true },
        familyId: { type: String, required: true, immutable: true }, // one login = one family
        userId: { type: Schema.Types.ObjectId, ref: "User", required: true, immutable: true },
        usedAt: { type: Date, default: null }, // set atomically on first use
        expiresAt: { type: Date, required: true },
        absoluteExpiresAt: { type: Date, required: true, immutable: true }, // inherited by every rotation
    },
    { strict: "throw" },
);

// Built only by the sync-indexes script (autoIndex is off in production). Add this model there.
refreshSessionSchema.index({ jti: 1 }, { unique: true });
refreshSessionSchema.index({ familyId: 1 });
refreshSessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 }); // TTL sweep runs ~every 60s, so code also checks expiry

export const RefreshSessionModel = model("RefreshSession", refreshSessionSchema);
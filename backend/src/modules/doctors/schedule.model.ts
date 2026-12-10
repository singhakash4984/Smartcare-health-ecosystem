import { model, Schema, type InferSchemaType } from "mongoose";
import { TIME_RE } from "../../utils/clinic-time.js"; // requires `export const TIME_RE`
import { MAX_RANGES, SLOT_MINUTES } from "./schedule.constants.js";

const rangeSchema = new Schema(
    {
        day: { type: Number, required: true, min: 0, max: 6, validate: Number.isInteger },
        start: { type: String, required: true, match: TIME_RE },
        end: { type: String, required: true, match: TIME_RE },
    },
    { _id: false },
);

const scheduleSchema = new Schema(
    {
        userId: { type: Schema.Types.ObjectId, ref: "User", required: true, immutable: true },
        slotMinutes: {
            type: Number,
            required: true,
            validate: {
                validator: (n: number) => (SLOT_MINUTES as readonly number[]).includes(n),
                message: "slotMinutes must be one of " + SLOT_MINUTES.join(", "),
            },
        },
        weekly: {
            type: [rangeSchema],
            default: [],
            validate: { validator: (a: unknown[]) => a.length <= MAX_RANGES, message: "too many ranges" },
        },
    },
    { timestamps: true, strict: "throw" },
);

// With autoIndex off in production this exists only after sync-indexes runs.
// Add DoctorScheduleModel to that script.
scheduleSchema.index({ userId: 1 }, { unique: true });

export type DoctorSchedule = InferSchemaType<typeof scheduleSchema>;
export const DoctorScheduleModel = model("DoctorSchedule", scheduleSchema);
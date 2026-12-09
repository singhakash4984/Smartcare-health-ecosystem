import { model, Schema, type InferSchemaType } from "mongoose";
import { start } from "repl";
import { required } from "zod/mini";

export const SLOT_MINUTES = [10, 15, 20, 30, 45, 60] as const;

const rangeSchema = new Schema(
    {
        day: { type: Number, required: true, min: 0, max: 6 },
        start: { type: String, required: true },
        end: { type: String, required: true },
    },
    { _id: false },
);

const scheduleSchema = new Schema(
    {
        userId: { type: Schema.Types.ObjectId, ref: "User", required: true, unique: true },
        slotMinutes: { type: Number, required: true, min: 5, max: 120 },
        weekly: { type: [rangeSchema], default: [] },
    },
    { timestamps: true },
);

export type DoctorSchedule = InferSchemaType<typeof scheduleSchema>;
export const DoctorScheduleModel = model("DoctorSchedule", scheduleSchema);
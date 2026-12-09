import { AppError } from "../../utils/app-error.js";
import { UserModel } from "../users/user.model.js";
import { DoctorScheduleModel, type DoctorSchedule } from "./schedule.model.js";
import type { UpsertScheduleInput } from "./schedule.schema.js";

function toSchedule(s: DoctorSchedule) {
    return {
        doctorId: s.userId.toString(),
        slotMinutes: s.slotMinutes,
        weekly: s.weekly.map((r) => ({ day: r.day, start: r.start, end: r.end })),
    };
}

export async function upsertSchedule(userId: string, input: UpsertScheduleInput) {
    const doctor = await UserModel.findOne({ _id: userId, role: "doctor" });
    if (!doctor) throw new AppError(404, "Doctor not found");

    const weekly = [...input.weekly].sort((a, b) => a.day - b.day || a.start.localeCompare(b.start));

    const schedule = await DoctorScheduleModel.findOneAndUpdate(
        { userId },
        { slotMinutes: input.slotMinutes, weekly },
        { upsert: true, returnDocument: "after", runValidators: true, setDefaultsOnInsert: true },
    );

    return toSchedule(schedule);
}

export async function getSchedule(userId: string) {
    const doctor = await UserModel.findOne({_id: userId, role: "doctor", isActive: true });
    const schedule = doctor && (await DoctorScheduleModel.findOne({ userId }));
    if (!doctor || !schedule) throw new AppError(404, "Schedule not set for this doctor");

    return toSchedule(schedule);
}   
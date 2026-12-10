import { AppError } from "../../utils/app-error.js";
import { toMinutes } from "../../utils/clinic-time.js";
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

const activeDoctor = (userId: string) =>
    UserModel.findOne({ _id: userId, role: "doctor", isActive: true }).select("_id").lean();

export async function upsertSchedule(userId: string, input: UpsertScheduleInput) {
    if (!(await activeDoctor(userId))) throw AppError.notFound("Doctor not found", { code: "DOCTOR_NOT_FOUND" });

    // TODO(policy): reject, grandfather or cancel future appointments outside the new hours.
    const weekly = [...input.weekly].sort(
        (a, b) => a.day - b.day || toMinutes(a.start) - toMinutes(b.start),
    );

    const schedule = await DoctorScheduleModel.findOneAndUpdate(
        { userId },
        { $set: { slotMinutes: input.slotMinutes, weekly } },
        { upsert: true, returnDocument: "after", runValidators: true, setDefaultsOnInsert: true },
    ).lean();
    if (!schedule) throw AppError.internal("Schedule upsert returned no document");

    return toSchedule(schedule);
}

export async function getSchedule(userId: string) {
    if (!(await activeDoctor(userId))) throw AppError.notFound("Doctor not found", { code: "DOCTOR_NOT_FOUND" });

    const schedule = await DoctorScheduleModel.findOne({ userId }).lean();
    if (!schedule) throw AppError.notFound("Schedule not set for this doctor", { code: "SCHEDULE_NOT_SET" });

    return toSchedule(schedule);
}
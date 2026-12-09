import { AppError } from "../../utils/app-error.js";
import { addDays, clinicNow, dayOfWeek, toHHmm, toMinutes } from "../../utils/clinic-time.js";
import { AppointmentModel } from "../appointments/appointment.model.js";
import { getSchedule } from "./schedule.service.js";

const MAX_DAYS_AHEAD = 30;

type Range = { day: number; start: string; end: string };

type SlotInput = {
    weekly: Range[];
    slotMinutes: number;
    date: string;
    today: string;
    nowMinutes: number;
    bookedTimes: Set<string>;
};

export function generateSlots({ weekly, slotMinutes, date, today, nowMinutes, bookedTimes }: SlotInput) {
    const day = dayOfWeek(date);
    const slots: { start: string; end: string }[] = [];

    for (const range of weekly) {
        if (range.day !== day) continue;

        const rangeEnd = toMinutes(range.end);
        for (let t = toMinutes(range.start); t + slotMinutes <= rangeEnd; t += slotMinutes) {
            const start = toHHmm(t);
            if (date == today && t <= nowMinutes) continue;
            if (bookedTimes.has(start)) continue;
            slots.push({ start, end: toHHmm(t + slotMinutes) });
        }
    }

    return slots;
}

export async function getFreeSlots(userId: string, date: string) {
    const { date: today, minutes: nowMinutes } = clinicNow();

    if (date < today) throw new AppError(400, "Date is in the past");
    if (date > addDays(today, MAX_DAYS_AHEAD)) {
        throw new AppError(400, `Slots can be viewed only ${MAX_DAYS_AHEAD} days ahead`);
    }

    const schedule = await getSchedule(userId);

    const booked = await AppointmentModel.find({ doctorId: userId, date, status: "booked" }).select("startTime");
    const bookedTimes = new Set(booked.map((a) => a.startTime));

    const slots = generateSlots({
        weekly: schedule.weekly,
        slotMinutes: schedule.slotMinutes,
        date,
        today,
        nowMinutes,
        bookedTimes,
    });

    return { doctorId: userId, date, slotMinutes: schedule.slotMinutes, slots };
}
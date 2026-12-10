import { AppError } from "../../utils/app-error.js";
import { addDays, clinicNow, dayOfWeek, toHHmm, toMinutes } from "../../utils/clinic-time.js";
import { AppointmentModel } from "../appointments/appointment.model.js";
import { getSchedule } from "./schedule.service.js";

export const MAX_DAYS_AHEAD = 30;
// Policy: a slot must start at least this far in the future (patients need travel time).
export const MIN_LEAD_MINUTES = 15;

type Range = { day: number; start: string; end: string };
type Interval = { start: number; end: number };

export type SlotInput = {
    weekly: Range[];
    slotMinutes: number;
    date: string;
    today: string;
    nowMinutes: number;
    booked: Interval[]; // minutes since midnight
};

export function generateSlots({ weekly, slotMinutes, date, today, nowMinutes, booked }: SlotInput) {
    // Without this, slotMinutes <= 0 is an infinite SYNCHRONOUS loop: one request freezes the pod.
    if (!Number.isInteger(slotMinutes) || slotMinutes < 1) {
        throw new RangeError(`slotMinutes must be a positive integer, got ${slotMinutes}`);
    }

    const earliest = date === today ? nowMinutes + MIN_LEAD_MINUTES : 0;
    const slots: { start: string; end: string }[] = [];

    const ranges = weekly
        .filter((r) => r.day === dayOfWeek(date))
        .sort((a, b) => toMinutes(a.start) - toMinutes(b.start)); // don't trust stored order

    for (const range of ranges) {
        const rangeEnd = toMinutes(range.end);
        for (let t = toMinutes(range.start); t + slotMinutes <= rangeEnd; t += slotMinutes) {
            const end = t + slotMinutes;
            if (t < earliest) continue;
            // Interval overlap, not string equality: survives slotMinutes and schedule changes.
            if (booked.some((b) => t < b.end && b.start < end)) continue;
            slots.push({ start: toHHmm(t), end: toHHmm(end) });
        }
    }
    return slots;
}

/** `now` is injectable so the date window and midnight boundaries are testable. */
export async function getFreeSlots(userId: string, date: string, now: Date = new Date()) {
    const { date: today, minutes: nowMinutes } = clinicNow(now);

    if (date < today) throw new AppError(400, "Date is in the past", "DATE_IN_PAST");
    if (date > addDays(today, MAX_DAYS_AHEAD)) {
        throw new AppError(400, `Slots can be viewed only ${MAX_DAYS_AHEAD} days ahead`, "DATE_TOO_FAR");
    }

    const schedule = await getSchedule(userId);

    // Needs an index: { doctorId: 1, date: 1, status: 1 } (sync-indexes must create it).
    const rows = await AppointmentModel.find({ doctorId: userId, date, status: "booked" })
        .select("startTime endTime")
        .lean();
    // toMinutes throws on corrupt data: loud 500 beats silently showing a taken slot as free.
    const booked = rows.map((a) => ({ start: toMinutes(a.startTime), end: toMinutes(a.endTime) }));

    const slots = generateSlots({
        weekly: schedule.weekly,
        slotMinutes: schedule.slotMinutes,
        date,
        today,
        nowMinutes,
        booked,
    });

    return { doctorId: userId, date, slotMinutes: schedule.slotMinutes, slots };
}
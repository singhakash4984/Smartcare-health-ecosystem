import { addDays, clinicNow, toMinutes } from "../../utils/clinic-time.js";

const MINUTES_PER_DAY = 1440;
const MS_PER_DAY = 86_400_000;

/** Pure and testable: does an appointment on `date` at `startTime` begin within the next `windowHours`? */
export function startsWithin(date: string, startTime: string, now: Date, windowHours: number): boolean {
    const { date: today, minutes } = clinicNow(now);
    const dayDiff = Math.round((Date.parse(`${date}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / MS_PER_DAY);
    const minutesAhead = dayDiff * MINUTES_PER_DAY + toMinutes(startTime) - minutes;
    return minutesAhead > 0 && minutesAhead <= windowHours * 60;
}

/**
 * Pure and testable: is a follow-up date today or at most `windowDays` days ahead?
 * A date in the past is NOT due: it is overdue, and nagging about it every night helps nobody.
 * String comparison is valid because the dates are zero-padded YYYY-MM-DD.
 */
export function followUpIsDue(followUpDate: string, now: Date, windowDays: number): boolean {
    const { date: today } = clinicNow(now);
    return followUpDate >= today && followUpDate <= addDays(today, windowDays);
}
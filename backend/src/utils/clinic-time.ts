/**
 * Clinic-local calendar helpers.
 *
 *   date     "YYYY-MM-DD"  a calendar day (not an instant)
 *   time     "HH:mm"       24h wall clock, 00:00-23:59
 *   minutes  integer 0-1439, minutes since local midnight
 *
 * The minutes model is valid ONLY because Asia/Kolkata has no DST (fixed +05:30).
 * Do not make CLINIC_TZ configurable without replacing it.
 *
 * Contract: malformed input THROWS RangeError, never returns NaN. Validate user
 * input at the boundary (Zod) first, so a throw here is a bug and becomes a logged 500.
 */
const CLINIC_TZ = "Asia/Kolkata";
export const MINUTES_PER_DAY = 1440;

export const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
export const TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;

// Built once: construction is expensive. "h23" guarantees midnight is "00", never "24".
const formatter = new Intl.DateTimeFormat("en-GB", {
    timeZone: CLINIC_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
});

// Bounded so a hostile string can't flood logs through an error message.
const preview = (v: unknown): string => JSON.stringify(String(v).slice(0, 32));

/** `now` is injectable so the midnight boundary is testable without fake timers. */
export function clinicNow(now: Date = new Date()): { date: string; minutes: number } {
    const parts: Record<string, string> = {};
    for (const p of formatter.formatToParts(now)) parts[p.type] = p.value;

    const date = `${parts.year}-${parts.month}-${parts.day}`;
    const minutes = Number(parts.hour) * 60 + Number(parts.minute);

    // ICU surprises (minimal builds, odd numerals): fail loud, never return a wrong "now".
    if (!DATE_RE.test(date) || !Number.isInteger(minutes)) {
        throw new Error("Intl returned unexpected clinic time parts; check the ICU build");
    }
    return { date, minutes };
}

/** True only for a real calendar day in strict YYYY-MM-DD form. Deliberately `boolean`,
 *  not a type predicate: a predicate would narrow the false branch to `never`. */
export function isRealDate(date: string): boolean {
    if (!DATE_RE.test(date)) return false;
    const d = new Date(`${date}T00:00:00Z`);
    // Round trip rejects 2026-02-30 on engines that roll it over to March.
    return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === date;
}

function utcMidnight(date: string): Date {
    if (!isRealDate(date)) throw new RangeError(`Invalid calendar date: ${preview(date)}`);
    return new Date(`${date}T00:00:00Z`);
}

/** 0 = Sunday ... 6 = Saturday. */
export const dayOfWeek = (date: string): number => utcMidnight(date).getUTCDay();

export function addDays(date: string, days: number): string {
    if (!Number.isSafeInteger(days)) throw new RangeError(`days must be an integer, got ${days}`);
    const d = utcMidnight(date);
    d.setUTCDate(d.getUTCDate() + days);
    return d.toISOString().slice(0, 10);
}

/** "HH:mm" -> minutes since midnight. Strict: no "9:30", no seconds, no "24:00". */
export function toMinutes(time: string): number {
    const m = TIME_RE.exec(time);
    if (!m) throw new RangeError(`Invalid HH:mm time: ${preview(time)}`);
    return Number(m[1]) * 60 + Number(m[2]);
}

/** Exact inverse of toMinutes for 0..1439. */
export function toHHmm(total: number): string {
    if (!Number.isInteger(total) || total < 0 || total >= MINUTES_PER_DAY) {
        throw new RangeError(`minutes must be an integer in 0..${MINUTES_PER_DAY - 1}, got ${total}`);
    }
    const h = String(Math.floor(total / 60)).padStart(2, "0");
    const m = String(total % 60).padStart(2, "0");
    return `${h}:${m}`;
}
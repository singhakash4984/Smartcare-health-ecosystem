import { z } from "zod";
import { TIME_RE, toMinutes } from "../../utils/clinic-time.js";
import { timeField } from "../../utils/schema.js";
import { MAX_RANGES, SLOT_MINUTES } from "./schedule.constants.js";

const rangeSchema = z.strictObject({
    day: z.number().int().min(0).max(6), // 0 = Sunday
    start: timeField,
    end: timeField,
});

export const upsertScheduleSchema = z
    .strictObject({
        slotMinutes: z.number().refine((n) => (SLOT_MINUTES as readonly number[]).includes(n), {
            message: "slotMinutes must be one of " + SLOT_MINUTES.join(", "),
        }),
        // Decide and lock with a test: .min(1) rejects "clear everything".
        weekly: z.array(rangeSchema).max(MAX_RANGES),
    })
    .superRefine((data, ctx) => {
        const byDay = new Map<number, { start: number; end: number }[]>();

        data.weekly.forEach((r, i) => {
            // toMinutes throws on bad input and a throw here would be a 500, so skip
            // ranges the field validators already rejected.
            if (!TIME_RE.test(r.start) || !TIME_RE.test(r.end)) return;

            const start = toMinutes(r.start);
            const end = toMinutes(r.end);

            if (end - start < data.slotMinutes) {
                ctx.addIssue({ code: "custom", path: ["weekly", i], message: "Range must fit at least one slot" });
                return;
            }
            const same = byDay.get(r.day) ?? [];
            if (same.some((o) => start < o.end && o.start < end)) {
                ctx.addIssue({ code: "custom", path: ["weekly", i], message: "Overlaps another range that day" });
            }
            same.push({ start, end });
            byDay.set(r.day, same);
        });
    });

export type UpsertScheduleInput = z.infer<typeof upsertScheduleSchema>;
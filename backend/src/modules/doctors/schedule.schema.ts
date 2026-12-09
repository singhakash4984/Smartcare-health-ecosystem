import { z } from "zod";
import { SLOT_MINUTES } from "./schedule.model.js";

const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use HH:mm, like 09:30");

const toMinutes = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));

const rangeSchema = z.object({
    day: z.number().int().min(0).max(6),
    start: time,
    end: time,
});

export const upsertScheduleSchema = z
    .object({
        slotMinutes: z
            .number()
            .refine((n) => (SLOT_MINUTES as readonly number[]).includes(n), {
                message: `slotMinutes must be one of ${SLOT_MINUTES.join(", ")}`,
            }),
            weekly: z.array(rangeSchema).max(21),
    })
    .superRefine((data, ctx) => {
        const byDay = new Map<number, { start: number; end: number }[]>();

        data.weekly.forEach((range, i) => {
            const start = toMinutes(range.start);
            const end = toMinutes(range.end);

            if (end - start < data.slotMinutes) {
                ctx.addIssue({
                    code: "custom",
                    path: ["weekly", i],
                    message: "End must be at least one slot after start",
                });
                return;
            }
            
            const sameDay = byDay.get(range.day) ?? [];
            if (sameDay.some((other) => start < other.end && other.start < end)) {
                ctx.addIssue({
                    code: "custom",
                    path: ["weekly", i],
                    message: "This range overlaps another range on the same day",
                });
            }
            sameDay.push({ start, end });
            byDay.set(range.day, sameDay);
        });
    });

export type UpsertScheduleInput = z.infer<typeof upsertScheduleSchema>;
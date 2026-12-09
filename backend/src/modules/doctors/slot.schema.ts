import { z } from "zod";
import { isRealDate } from "../../utils/clinic-time.js";

export const slotsQuerySchema = z.object({
    date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD, like 2026-12-14")
    .refine(isRealDate, "Not a real calendar date"),
});
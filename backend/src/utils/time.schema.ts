import { z } from "zod";
import { isRealDate } from "./clinic-time.js";

export const dateField = z.string().refine(isRealDate, "Not a real calendar date");
export const timeField = z
    .string()
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Expected HH:mm");
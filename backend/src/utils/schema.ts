// src/utils/schema.ts
import { z } from "zod";
import { isRealDate, TIME_RE } from "./clinic-time.js";

export const objectId = z.string().regex(/^[0-9a-f]{24}$/i, "Invalid id");
export const dateField = z.string().refine(isRealDate, "Not a real calendar date");
export const timeField = z.string().regex(TIME_RE, "Expected HH:mm");
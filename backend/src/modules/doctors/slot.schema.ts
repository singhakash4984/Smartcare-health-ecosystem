import { z } from "zod";
import { dateField } from "../../utils/schema.js";

export const slotsQuerySchema = z.strictObject({ date: dateField });
import { z } from "zod";
import { objectId } from "../../utils/schema.js";
import { STAFF_ROLES } from "../users/user.constants.js";

export const userParamsSchema = z.strictObject({ id: objectId });
export const setStatusSchema = z.strictObject({ isActive: z.boolean() });
export const setRoleSchema = z.strictObject({ role: z.enum(STAFF_ROLES) });

export type SetStatusInput = z.infer<typeof setStatusSchema>;
export type SetRoleInput = z.infer<typeof setRoleSchema>;
import { z } from "zod";
import { ROLES, STAFF_ROLES } from "./user.constants.js";

const intParam = z.string().regex(/^\d{1,6}$/, "Expected a whole number").transform(Number);

export const createUserSchema = z.strictObject({
    name: z.string().trim().min(2).max(60),
    email: z.string().trim().toLowerCase().pipe(z.email()),
    password: z.string().min(8).max(128),
    role: z.enum(STAFF_ROLES), // "admin" and "patient" can never be created here
});

export const listUsersQuerySchema = z.strictObject({
    role: z.enum(ROLES).optional(),
    page: intParam.pipe(z.number().int().min(1).max(500)).default(1),
    limit: intParam.pipe(z.number().int().min(1).max(100)).default(20),
});

export type CreateUserInput = z.infer<typeof createUserSchema>;
export type ListUsersQuery = z.infer<typeof listUsersQuerySchema>;
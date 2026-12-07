import { email, z } from "zod";
import { ROLES } from "./user.model.js";

export const STAFF_ROLES = ["doctor", "receptionist", "lab", "pharmacist"] as const;

export const createUserSchema = z.object({
    name: z.string().trim().min(2).max(60),
    email: z.string().trim().toLowerCase().pipe(z.email()),
    password: z.string().min(8).max(128),
    role: z.enum(STAFF_ROLES),
});

export const listUsersQuerySchema = z.object({
    role: z.enum(ROLES).optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
});

export type CreateUserInput = z.infer<typeof createUserSchema>;
export type ListUsersQuery = z.infer<typeof listUsersQuerySchema>;
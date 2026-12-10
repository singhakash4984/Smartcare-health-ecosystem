import { z } from "zod";

const email = z.string().trim().toLowerCase().pipe(z.email());

export const registerSchema = z.strictObject({
    name: z.string().trim().min(2).max(60),
    email,
    password: z.string().min(8).max(128),
});

export const loginSchema = z.strictObject({
    email,
    password: z.string().min(1).max(128), // no policy hints on login
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
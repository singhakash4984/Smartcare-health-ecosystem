import argon2 from "argon2";
import mongoose from "mongoose";
import { z } from "zod";
import { connectDB } from "../config/db.js";
import { UserModel } from "../modules/users/user.model.js";
import { logger } from "../utils/logger.js";

const schema = z.object({
    ADMIN_NAME: z.string().trim().min(2).default("Admin"),
    ADMIN_EMAIL: z.string().trim().toLowerCase().pipe(z.email()),
    ADMIN_PASSWORD: z.string().min(12),
});

const parsed = schema.safeParse(process.env);

if (!parsed.success) {
    console.error("Invalid admin variables in .env:\n" + z.prettifyError(parsed.error));
    process.exit(1);
}

const { ADMIN_NAME, ADMIN_EMAIL, ADMIN_PASSWORD } = parsed.data;

await connectDB();

const existing = await UserModel.findOne({ email: ADMIN_EMAIL });

if (existing) {
    logger.info(`User ${ADMIN_EMAIL} already exists with role "${existing.role}". Nothing changed`);
}   else {
    const passwordHash = await argon2.hash(ADMIN_PASSWORD);
    await UserModel.create({ name: ADMIN_NAME, email: ADMIN_EMAIL, passwordHash, role: "admin" });
    logger.info(`Admin created: ${ADMIN_EMAIL}`);
}

await mongoose.disconnect();
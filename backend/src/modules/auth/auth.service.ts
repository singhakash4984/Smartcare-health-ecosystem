import argon2 from "argon2";
import { mongo } from "mongoose";
import { AppError } from "../../utils/app-error.js";
import { UserModel } from "../users/user.model.js";
import type { RegisterInput } from "./auth.schema.js";

export async function registerPatient({ name, email, password }: RegisterInput) {
    const passwordHash = await argon2.hash(password);

    try {
        const user = await UserModel.create({ name, email, passwordHash, role: "patient" });
        return { id: user.id as string, name: user.name, email: user.email, role: user.role };
    }   catch (err) {
        if (err instanceof mongo.MongoServerError && err.code === 11000) {
            throw new AppError(409, "Email already registered");
        }
        throw err;
    }
}
import argon2 from "argon2";
import { mongo } from "mongoose";
import { AppError } from "../../utils/app-error.js";
import { type Role } from "../../utils/tokens.js"
import { UserModel } from "./user.model.js";
import type { ListUsersQuery } from "./user.schema.js";

type  NewUser = { name: string; email: string; password: string; role: Role };

export async function createUser({ name, email, password, role }: NewUser) {
    const passwordHash = await argon2.hash(password);

    try {
        const user = await UserModel.create({ name, email, passwordHash, role });
        return { id: user.id as string, name: user.name, email: user.email, role: user.role };
    }   catch (err) {
        if (err instanceof mongo.MongoServerError && err.code === 11000) {
            throw new AppError(409, "Email already registered");
        }
        throw err;
    }
}

export async function listUsers({ role, page, limit }: ListUsersQuery) {
    const filter = role ? { role } : {};

    const [users, total] = await Promise.all([
        UserModel.find(filter)
        .sort({ createdAt: -1})
        .skip((page - 1) * limit)
        .limit(limit),
        UserModel.countDocuments(filter),
    ]);

    return {
        items: users.map((u) => ({
            id: u.id as string,
            name: u.name,
            email: u.email,
            role: u.role,
            isActive: u.isActive,
            createdAt: u.createdAt,
        })),
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
    };
}
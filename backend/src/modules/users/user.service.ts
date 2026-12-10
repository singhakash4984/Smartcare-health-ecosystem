import { mongo } from "mongoose";
import { AppError } from "../../utils/app-error.js";
import { hashPassword } from "../../utils/password.js";
import { UserModel } from "./user.model.js";
import type { Role } from "./user.constants.js";
import type { ListUsersQuery } from "./user.schema.js";

type NewUser = { name: string; email: string; password: string; role: Role };

export async function createUser({ name, email, password, role }: NewUser) {
    const passwordHash = await hashPassword(password); // shared parameters, so needsRehash stays quiet

    try {
        const user = await UserModel.create({ name, email, passwordHash, role });
        return { id: String(user._id), name: user.name, email: user.email, role: user.role };
    } catch (err) {
        if (err instanceof mongo.MongoServerError && err.code === 11000) {
            throw AppError.conflict("Email already registered", { code: "EMAIL_TAKEN" });
        }
        throw err;
    }
}

export async function listUsers({ role, page, limit }: ListUsersQuery) {
    const filter = role ? { role } : {};

    const [users, total] = await Promise.all([
        UserModel.find(filter)
            .select("name email role isActive createdAt")
            .sort({ createdAt: -1, _id: 1 }) // _id breaks ties so pages never duplicate or skip
            .skip((page - 1) * limit)
            .limit(limit)
            .lean(),
        UserModel.countDocuments(filter),
    ]);

    return {
        items: users.map((u) => ({
            id: String(u._id),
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
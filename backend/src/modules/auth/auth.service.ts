import argon2 from "argon2";
import { AppError } from "../../utils/app-error.js";
import { signAccessToken, signRefreshToken, verifyRefreshToken } from "../../utils/tokens.js";
import { UserModel } from "../users/user.model.js";
import { createUser } from "../users/user.service.js";
import type { LoginInput, RegisterInput } from "./auth.schema.js";

const dummyHash = await argon2.hash("dummy-password");

export function registerPatient(input: RegisterInput) {
    return createUser({ ...input, role: "patient"});
}

export async function loginUser({ email, password }: LoginInput) {
    const user = await UserModel.findOne({ email }).select("+passwordHash");
    const passwordOk = await argon2.verify(user?.passwordHash ?? dummyHash, password);

    if (!user || !passwordOk || !user.isActive) {
        throw new AppError(401, "Invalid email  or password");
    }

    const authUser = { id: user.id as string, role: user.role };

    return {
        user: { id: authUser.id, name: user.name, email: user.email, role: user.role },
        accessToken: await signAccessToken(authUser),
        refreshToken: await signRefreshToken(authUser),
    };
}

export async function refreshSession(token: unknown) {
    if (typeof token !== "string") throw new AppError(401, "Not Authenticated");

    let payload;
    try {
        payload = await verifyRefreshToken(token);
    }   catch {
        throw new AppError(401, "Invalid or expired token");
    }

    const user = await UserModel.findById(payload.id);
    if (!user || !user.isActive) throw new AppError(401, "Account not found or disabled");  

    const authUser = { id: user.id as string, role: user.role };

    return {
        accessToken: await signAccessToken(authUser),
        refreshToken: await signRefreshToken(authUser),
    };
}
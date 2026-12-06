import { jwtVerify, SignJWT } from "jose";
import { env } from "../config/env.js";
import type { ROLES } from "../modules/users/user.model.js";

export type  Role = (typeof ROLES)[number];
export type AuthUser = { id: string; role: Role };

const encoder = new TextEncoder();
const accessKey = encoder.encode(env.JWT_ACCESS_SECRET);
const refreshKey = encoder.encode(env.JWT_REFRESH_SECRET);

function sign(user: AuthUser, key: Uint8Array, expiresIn: string) {
    return new SignJWT({ role: user.role })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(user.id)
    .setIssuedAt()
    .setExpirationTime(expiresIn)
    .sign(key);
}

async function verify(token: string, key: Uint8Array): Promise<AuthUser> {
    const { payload } = await jwtVerify(token, key, { algorithms: ["HS256"] });
    return { id: payload.sub as string, role: payload.role as Role };
}

export const signAccessToken = (user: AuthUser) => sign(user, accessKey, "15m");
export const signRefreshToken = (user: AuthUser) => sign(user, refreshKey, "7d");
export const verifyAccessToken = (token: string) => verify(token, accessKey);
export const verifyRefreshToken = (token: string) => verify(token, refreshKey);

import { randomUUID } from "node:crypto";
import argon2 from "argon2";
import { errors as joseErrors } from "jose";
import { AppError } from "../../utils/app-error.js";
import { env } from "../../config/env.js";
import { logger } from "../../utils/logger.js";
import { hashPassword, needsRehash } from "../../utils/password.js";
import { signAccessToken, signRefreshToken, verifyRefreshToken, type AuthUser } from "../../utils/tokens.js";
import { UserModel } from "../users/user.model.js";
import { createUser } from "../users/user.service.js";
import type { LoginInput, RegisterInput } from "./auth.schema.js";
import { RefreshSessionModel } from "./refresh-session.model.js";

const ABSOLUTE_SESSION_MS = 30 * 24 * 60 * 60 * 1000; // hard cap from first login: move to env.ts
const REUSE_GRACE_MS = 10_000; // parallel refreshes from one browser, not an attacker

// Lazy and built from the SAME options as real hashes, so unknown-email timing matches.
let dummyHash: Promise<string> | undefined;
const getDummyHash = () => (dummyHash ??= hashPassword("timing-equalizer-not-a-password"));

const invalidCredentials = () =>
    new AppError(401, "Invalid email or password", { code: "INVALID_CREDENTIALS" });
const refreshInvalid = (code = "REFRESH_INVALID") =>
    new AppError(401, "Session expired, please log in again", { code });

export function registerPatient(input: RegisterInput) {
    return createUser({ ...input, role: "patient" });
}

type Family = { familyId: string; absoluteExpiresAt: Date };

async function issueTokens(user: AuthUser, family?: Family) {
    const now = Date.now();
    const familyId = family?.familyId ?? randomUUID();
    const absoluteExpiresAt = family?.absoluteExpiresAt ?? new Date(now + ABSOLUTE_SESSION_MS);
    const jti = randomUUID();

    await RefreshSessionModel.create({
        jti,
        familyId,
        userId: user.id,
        expiresAt: new Date(Math.min(now + env.REFRESH_TTL_SECONDS * 1000, absoluteExpiresAt.getTime())),
        absoluteExpiresAt,
    });

    return {
        accessToken: await signAccessToken(user),
        refreshToken: await signRefreshToken(user, jti),
    };
}

const revokeFamily = (familyId: string) => RefreshSessionModel.deleteMany({ familyId });

export async function loginUser({ email, password }: LoginInput) {
    const user = await UserModel.findOne({ email }).select("+passwordHash");
    const ok = await argon2.verify(user?.passwordHash ?? (await getDummyHash()), password);
    if (!user || !ok || !user.isActive) throw invalidCredentials();

    // Upgrade old hashes after a parameter bump. Best-effort: never fail a valid login over it.
    if (needsRehash(user.passwordHash)) {
        try {
            await UserModel.updateOne({ _id: user._id }, { $set: { passwordHash: await hashPassword(password) } });
        } catch (err) {
            logger.warn({ err, userId: String(user._id) }, "password rehash failed");
        }
    }

    const authUser: AuthUser = { id: String(user._id), role: user.role };
    const tokens = await issueTokens(authUser);
    return {
        user: { id: authUser.id, name: user.name, email: user.email, role: user.role },
        ...tokens,
    };
}

export async function refreshSession(token: unknown): Promise<{ accessToken: string; refreshToken?: string }> {
    if (typeof token !== "string" || token.length === 0) {
        throw new AppError(401, "Authentication required", { code: "AUTH_REQUIRED" });
    }

    let payload;
    try {
        payload = await verifyRefreshToken(token);
    } catch (err) {
        if (err instanceof joseErrors.JOSEError) throw refreshInvalid();
        throw err; // infrastructure failure: a 500, never a fake "log in again"
    }

    const now = new Date();

    // Atomic claim: exactly one of N parallel requests wins this update.
    const claimed = await RefreshSessionModel.findOneAndUpdate(
        { jti: payload.jti, usedAt: null, expiresAt: { $gt: now }, absoluteExpiresAt: { $gt: now } },
        { $set: { usedAt: now } },
    ).lean();

    const session = claimed ?? (await RefreshSessionModel.findOne({ jti: payload.jti }).lean());
    if (!session) throw refreshInvalid(); // unknown, or swept by the TTL index

    // Role and active flag always come from the DB, never from the old token.
    const user = await UserModel.findById(session.userId).select("role isActive").lean();
    if (!user || !user.isActive) {
        await revokeFamily(session.familyId);
        throw refreshInvalid("ACCOUNT_DISABLED");
    }
    const authUser: AuthUser = { id: String(session.userId), role: user.role };

    if (claimed) {
        return issueTokens(authUser, {
            familyId: session.familyId,
            absoluteExpiresAt: session.absoluteExpiresAt,
        });
    }

    // We lost the claim, or the token was already used.
    if (session.expiresAt <= now || session.absoluteExpiresAt <= now) throw refreshInvalid("REFRESH_EXPIRED");

    if (session.usedAt && now.getTime() - session.usedAt.getTime() <= REUSE_GRACE_MS) {
        // Same browser, parallel requests: the winner already set a fresh refresh cookie.
        // Give this one an access token only, so we don't fork the family.
        return { accessToken: await signAccessToken(authUser) };
    }

    // A used token came back after the grace window: assume theft, kill the whole family.
    logger.warn({ familyId: session.familyId, userId: authUser.id }, "refresh token reuse detected");
    await revokeFamily(session.familyId);
    throw refreshInvalid("REFRESH_REUSED");
}

/** Logout: best-effort revoke. An invalid or expired token needs no revoking. */
export async function revokeSession(token: unknown): Promise<void> {
    if (typeof token !== "string" || token.length === 0) return;
    try {
        const { jti } = await verifyRefreshToken(token);
        const s = await RefreshSessionModel.findOne({ jti }).select("familyId").lean();
        if (s) await revokeFamily(s.familyId);
    } catch (err) {
        if (!(err instanceof joseErrors.JOSEError)) throw err;
    }
}

export async function getMe(userId: string) {
    const user = await UserModel.findById(userId).select("name email role isActive").lean();
    if (!user || !user.isActive) throw new AppError(401, "Account not found or disabled", { code: "ACCOUNT_DISABLED" });
    return { id: String(user._id), name: user.name, email: user.email, role: user.role };
}
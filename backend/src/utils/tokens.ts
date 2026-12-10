import { randomUUID } from "node:crypto";
import { jwtVerify, SignJWT, errors as joseErrors } from "jose";
import { z } from "zod";
import { env } from "../config/env.js";
import { ROLES } from "../modules/users/user.constants.js"; // see note below

export type Role = (typeof ROLES)[number];
export type AuthUser = { id: string; role: Role };
type TokenType = "access" | "refresh";

const encoder = new TextEncoder();
const keys: Record<TokenType, Uint8Array> = {
    access: encoder.encode(env.JWT_ACCESS_SECRET),
    refresh: encoder.encode(env.JWT_REFRESH_SECRET),
};
const ttl: Record<TokenType, number> = {
    access: env.ACCESS_TTL_SECONDS,
    refresh: env.REFRESH_TTL_SECONDS, // same source as cookies.ts
};

// Proves the payload's shape. The old `as` casts proved nothing.
const claimsSchema = z.object({
    sub: z.string().regex(/^[0-9a-f]{24}$/i), // Mongo ObjectId hex
    role: z.enum(ROLES),
    typ: z.enum(["access", "refresh"]),
    jti: z.string().min(1),
});

// The caller may supply the jti so the refresh-session row and the token agree.
async function sign(user: AuthUser, type: TokenType, jti: string = randomUUID()): Promise<string> {
    return new SignJWT({ role: user.role, typ: type })
        .setProtectedHeader({ alg: "HS256" })
        .setSubject(user.id)
        .setIssuer(env.JWT_ISSUER)
        .setAudience(env.JWT_AUDIENCE)
        .setJti(jti)
        .setIssuedAt()
        .setExpirationTime(`${ttl[type]}s`)
        .sign(keys[type]);
}

export type VerifiedToken = AuthUser & { jti: string; exp: number };

async function verify(token: string, type: TokenType): Promise<VerifiedToken> {
    const { payload } = await jwtVerify(token, keys[type], {
        algorithms: ["HS256"],
        issuer: env.JWT_ISSUER,
        audience: env.JWT_AUDIENCE,
        clockTolerance: 5, // seconds: multi-pod clock drift
        requiredClaims: ["sub", "exp", "iat", "jti"],
    });

    const claims = claimsSchema.safeParse(payload);
    if (!claims.success || claims.data.typ !== type) {
        // Valid signature, bad content: a jose error, so callers map it to 401.
        throw new joseErrors.JWTClaimValidationFailed("invalid token claims", payload, "claims");
    }
    return {
        id: claims.data.sub,
        role: claims.data.role,
        jti: claims.data.jti,
        exp: payload.exp as number, // guaranteed by requiredClaims
    };
}

export const signAccessToken = (user: AuthUser) => sign(user, "access");
export const signRefreshToken = (user: AuthUser, jti?: string) => sign(user, "refresh", jti);
export const verifyAccessToken = (token: string) => verify(token, "access");
export const verifyRefreshToken = (token: string) => verify(token, "refresh");
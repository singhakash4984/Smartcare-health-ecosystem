import type { RequestHandler } from "express";
import { AppError } from "../../utils/app-error.js";
import { clearAuthCookies, REFRESH_COOKIE, setAccessCookie, setAuthCookies } from "../../utils/cookies.js";
import { loginSchema, registerSchema } from "./auth.schema.js";
import * as service from "./auth.service.js";

export const register: RequestHandler = async (req, res) => {
    const input = registerSchema.parse(req.body);
    res.status(201).json({ success: true, data: await service.registerPatient(input) });
};

export const login: RequestHandler = async (req, res) => {
    const input = loginSchema.parse(req.body);
    const { user, accessToken, refreshToken } = await service.loginUser(input);
    setAuthCookies(res, accessToken, refreshToken);
    res.json({ success: true, data: user });
};

export const refresh: RequestHandler = async (req, res) => {
    try {
        // No `?.`: if cookie-parser isn't mounted this should be a loud 500.
        const { accessToken, refreshToken } = await service.refreshSession(req.cookies[REFRESH_COOKIE]);
        if (refreshToken) setAuthCookies(res, accessToken, refreshToken);
        else setAccessCookie(res, accessToken); // parallel-refresh grace path
        res.json({ success: true, message: "Session refreshed" });
    } catch (err) {
        // A dead session must not leave dead cookies that the SPA keeps replaying.
        if (err instanceof AppError && err.statusCode === 401) clearAuthCookies(res);
        throw err;
    }
};

export const logout: RequestHandler = async (req, res) => {
    await service.revokeSession(req.cookies[REFRESH_COOKIE]);
    clearAuthCookies(res);
    res.json({ success: true, message: "Logged out" });
};

export const me: RequestHandler = async (req, res) => {
    const actor = req.user;
    if (!actor) throw new Error("me ran before authenticate(); fix route order");
    res.json({ success: true, data: await service.getMe(actor.id) });
};
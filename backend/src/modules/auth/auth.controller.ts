import type { RequestHandler } from "express";
import { AppError } from "../../utils/app-error.js";
import { clearAuthCookies, setAuthCookies } from "../../utils/cookies.js";
import { UserModel } from "../users/user.model.js";
import { loginSchema, registerSchema } from "./auth.schema.js";
import { loginUser, refreshSession, registerPatient } from "./auth.service.js";

export const register: RequestHandler = async (req, res) => {
    const input = registerSchema.parse(req.body);
    const user = await registerPatient(input);
    res.status(201).json({ success: true, data: user });
};

export const login: RequestHandler = async (req, res) => {
    const input = loginSchema.parse(req.body);
    const { user, accessToken, refreshToken } = await loginUser(input);
    setAuthCookies(res, accessToken, refreshToken);
    res.json({ success: true, data: user });
};

export const refresh: RequestHandler = async (req, res) => {
    const { accessToken, refreshToken } = await refreshSession(req.cookies?.refreshToken);
    setAuthCookies(res, accessToken, refreshToken);
    res.json({ success: true, message: "Session refreshed" });
};

export const logout: RequestHandler = (_req, res) => {
    clearAuthCookies(res);
    res.json({ success: true, message: "Logged Out" });
};

export const me: RequestHandler = async (req, res) => {
    const user = await UserModel.findById(req.user!.id);    
    if (!user || !user.isActive) throw new AppError(401, "Account not found or disabled");
    res.json({ success: true, data: { id: user.id, name: user.name, email: user.email, role: user.role } });
};
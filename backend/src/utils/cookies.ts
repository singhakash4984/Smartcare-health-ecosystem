import type { CookieOptions, Response } from "express";
import { env } from "../config/env.js";

const base: CookieOptions = {
    httpOnly: true,
    secure: env.NODE_ENV === "production",
    sameSite: "lax",
};

const accessOptions: CookieOptions = { ...base, path: "/" };
const refreshOptions: CookieOptions = {...base, path: "/api/v1/auth" };

export function setAuthCookies(res: Response, accessToken: string, refreshToken: string) {
    res.cookie("accessToken", accessToken, { ...accessOptions, maxAge: 15 * 60 * 1000 });
    res.cookie("refreshToken", refreshToken, { ...refreshOptions, maxAge: 7 * 24 * 60 * 60 * 1000 });
}

export function clearAuthCookies(res: Response) {
    res.clearCookie("accessToken", accessOptions);
    res.clearCookie("refreshToken", refreshOptions);
}
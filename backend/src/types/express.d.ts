import type { AuthUser } from "../utils/tokens.ts";

declare global {
    namespace Express {
        interface Request {
            user?: AuthUser;
        }
    }
}

export {};
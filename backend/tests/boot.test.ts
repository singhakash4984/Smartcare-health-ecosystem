import { describe, expect, it } from "vitest";
import request from "supertest";

describe("app", () => {
    it("boots and serves liveness", async () => {
        const { app } = await import("../src/app.js");
        const res = await request(app).get("/api/v1/health/live");
        expect(res.status).toBe(200);
    });

    it("returns the JSON 404 envelope", async () => {
        const { app } = await import("../src/app.js");
        const res = await request(app).get("/api/v1/nope");
        expect(res.status).toBe(404);
        expect(res.body.code).toBe("NOT_FOUND");
    });
});
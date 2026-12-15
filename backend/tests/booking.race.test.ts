import mongoose from "mongoose";
import { describe, expect, it } from "vitest";
import { AppointmentModel } from "../src/modules/appointments/appointment.model.js";

describe("double-booking guard", () => {
    it("lets exactly one of 10 parallel inserts into one slot succeed", async () => {
        const doctorId = new mongoose.Types.ObjectId();
        const attempts = Array.from({ length: 10 }, () =>
            AppointmentModel.create({
                doctorId,
                patientId: new mongoose.Types.ObjectId(),
                date: "2030-01-07",
                startTime: "10:00",
                endTime: "10:30",
            }),
        );
        const results = await Promise.allSettled(attempts);

        expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
        expect(await AppointmentModel.countDocuments({ doctorId })).toBe(1);
    });

    it("frees the slot after a cancel", async () => {
        const doctorId = new mongoose.Types.ObjectId();
        const slot = { doctorId, date: "2030-01-07", startTime: "10:00", endTime: "10:30" };
        const first = await AppointmentModel.create({ ...slot, patientId: new mongoose.Types.ObjectId() });
        await AppointmentModel.updateOne({ _id: first._id }, { $set: { status: "cancelled" } });
        await expect(
            AppointmentModel.create({ ...slot, patientId: new mongoose.Types.ObjectId() }),
        ).resolves.toBeDefined();
    });
});
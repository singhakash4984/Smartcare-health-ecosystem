import { connectDB, disconnectDB } from "../config/db.js";
import { AppointmentModel } from "../modules/appointments/appointment.model.js";
import { REMINDER_WINDOW_HOURS } from "../modules/notification/notification.constants.js";
import { notify } from "../modules/notification/notification.service.js";
import { addDays, clinicNow, toMinutes } from "../utils/clinic-time.js";
import { logger } from "../utils/logger.js";

/** Pure and testable: is this appointment inside the next `windowHours`? */
export function startsWithin(date: string, startTime: string, now: Date, windowHours: number): boolean {
    const { date: today, minutes } = clinicNow(now);
    const dayDiff = Math.round(
        (Date.parse(`${date}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86_400_000,
    );
    const minutesAhead = dayDiff * 1440 + toMinutes(startTime) - minutes;
    return minutesAhead > 0 && minutesAhead <= windowHours * 60;
}

async function main(): Promise<void> {
    await connectDB();
    try {
        const now = new Date();
        const { date: today } = clinicNow(now);
        // Candidate days only; the exact window is checked per row.
        const rows = await AppointmentModel.find({
            status: "booked",
            date: { $gte: today, $lte: addDays(today, 2) },
        })
            .select("patientId date startTime")
            .lean();

        let created = 0;
        for (const a of rows) {
            if (!startsWithin(a.date, a.startTime, now, REMINDER_WINDOW_HOURS)) continue;
            const made = await notify({
                userId: String(a.patientId),
                type: "appointment.reminder",
                title: "Appointment reminder",
                body: `You have an appointment on ${a.date} at ${a.startTime}.`,
                ref: `appointment:${a._id}`,
                dedupeKey: `reminder:${a._id}`, // one reminder per appointment, however often this runs
            });
            if (made) created += 1;
        }
        logger.info({ checked: rows.length, created }, "reminders processed");
    } finally {
        await disconnectDB();
    }
}

main().then(
    () => {
        process.exitCode = 0;
    },
    (err) => {
        logger.fatal({ err }, "reminder run failed");
        process.exitCode = 1;
    },
);
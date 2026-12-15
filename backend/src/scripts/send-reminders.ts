import { connectDB, disconnectDB } from "../config/db.js";
import { AppointmentModel } from "../modules/appointments/appointment.model.js";
import { ConsultationModel } from "../modules/consultation/consultation.model.js";
import { FOLLOW_UP_WINDOW_DAYS, REMINDER_WINDOW_HOURS } from "../modules/notification/notification.constants.js";
import { notify } from "../modules/notification/notification.service.js";
import { followUpIsDue, startsWithin } from "../modules/notification/reminder.rules.js";
import { addDays, clinicNow } from "../utils/clinic-time.js";
import { logger } from "../utils/logger.js";

async function sendAppointmentReminders(now: Date): Promise<{ checked: number; created: number }> {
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
    return { checked: rows.length, created };
}

/**
 * Tells a patient their doctor advised a follow-up visit that is now close, UNLESS they already
 * have a booked appointment with that doctor from today on (they did the right thing: no nagging).
 */
async function sendFollowUpAlerts(now: Date): Promise<{ checked: number; created: number }> {
    const { date: today } = clinicNow(now);

    const consultations = await ConsultationModel.find({
        followUpDate: { $gte: today, $lte: addDays(today, FOLLOW_UP_WINDOW_DAYS) },
    })
        .select("patientId doctorId followUpDate")
        .lean();
    const due = consultations.filter((c) => c.followUpDate && followUpIsDue(c.followUpDate, now, FOLLOW_UP_WINDOW_DAYS));
    if (due.length === 0) return { checked: consultations.length, created: 0 };

    // One query for every "already booked" check, not one per consultation.
    const booked = await AppointmentModel.find({
        status: "booked",
        date: { $gte: today },
        patientId: { $in: due.map((c) => c.patientId) },
        doctorId: { $in: due.map((c) => c.doctorId) },
    })
        .select("patientId doctorId")
        .lean();
    const alreadyBooked = new Set(booked.map((a) => `${a.patientId}:${a.doctorId}`));

    let created = 0;
    for (const c of due) {
        if (alreadyBooked.has(`${c.patientId}:${c.doctorId}`)) continue;
        const made = await notify({
            userId: String(c.patientId),
            type: "followup.due",
            title: "Follow-up visit due",
            body: `Your doctor advised a follow-up visit around ${c.followUpDate}. Please book an appointment.`,
            ref: `consultation:${c._id}`,
            dedupeKey: `followup:${c._id}`, // one alert per consultation, however often this runs
        });
        if (made) created += 1;
    }
    return { checked: consultations.length, created };
}

async function main(): Promise<void> {
    await connectDB();
    try {
        const now = new Date();
        const reminders = await sendAppointmentReminders(now);
        const followUps = await sendFollowUpAlerts(now);
        logger.info({ reminders, followUps }, "reminders processed");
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
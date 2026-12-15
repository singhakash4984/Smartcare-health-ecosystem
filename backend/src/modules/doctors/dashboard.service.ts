import type { Types } from "mongoose";
import { AppError } from "../../utils/app-error.js";
import { addDays, clinicNow, toHHmm } from "../../utils/clinic-time.js";
import type { AuthUser } from "../../utils/tokens.js";
import { AppointmentModel, type Appointment } from "../appointments/appointment.model.js";
import { LabOrderModel } from "../lab/lab.model.js";
import { UserModel } from "../users/user.model.js";

type Row = Appointment & { _id: Types.ObjectId };

const UPCOMING_DAYS = 7;
// Booked appointments whose start time passed without a consultation (finished OR no-show).
// Bounded, or every old no-show would sit on the dashboard forever.
const OVERDUE_LOOKBACK_DAYS = 30;
const OVERDUE_LIST_LIMIT = 10;
const LAB_RECENT_DAYS = 7;
const MS_PER_DAY = 86_400_000;

// The doctor is treating these patients, so `reason` is included (reception's list omits it).
function toItem(a: Row, names: Map<string, string>) {
    return {
        id: a._id.toString(),
        patientId: a.patientId.toString(),
        patientName: names.get(a.patientId.toString()) ?? null,
        date: a.date,
        startTime: a.startTime,
        endTime: a.endTime,
        status: a.status,
        reason: a.reason ?? null,
    };
}

/**
 * One screen for the doctor's day. Read-only; every query is scoped to the caller's own id,
 * so there is no id in the URL to tamper with. `now` is injectable so day boundaries are testable.
 */
export async function getDoctorDashboard(actor: AuthUser, now: Date = new Date()) {
    if (actor.role !== "doctor") throw AppError.forbidden(); // fail closed, whatever the router says

    const doctorId = actor.id;
    const { date: today, minutes } = clinicNow(now);
    const nowTime = toHHmm(minutes);

    const started = { $or: [{ date: { $lt: today } }, { date: today, startTime: { $lte: nowTime } }] };
    const overdueFilter = {
        doctorId,
        status: "booked" as const,
        $and: [started, { date: { $gte: addDays(today, -OVERDUE_LOOKBACK_DAYS) } }],
    };

    const [todayRows, next, upcoming, overdueRows, overdueCount, pendingLabs, recentLabs] = await Promise.all([
        AppointmentModel.find({ doctorId, date: today }).sort({ startTime: 1, _id: 1 }).lean(),
        AppointmentModel.findOne({
            doctorId,
            status: "booked",
            $or: [{ date: today, startTime: { $gt: nowTime } }, { date: { $gt: today } }],
        })
            .sort({ date: 1, startTime: 1 })
            .lean(),
        AppointmentModel.countDocuments({
            doctorId,
            status: "booked",
            date: { $gt: today, $lte: addDays(today, UPCOMING_DAYS) },
        }),
        AppointmentModel.find(overdueFilter).sort({ date: -1, startTime: -1 }).limit(OVERDUE_LIST_LIMIT).lean(),
        AppointmentModel.countDocuments(overdueFilter),
        LabOrderModel.countDocuments({ doctorId, status: { $in: ["ordered", "sample_collected"] } }),
        LabOrderModel.countDocuments({
            doctorId,
            status: "completed",
            completedAt: { $gte: new Date(now.getTime() - LAB_RECENT_DAYS * MS_PER_DAY) },
        }),
    ]);

    // One query for every patient name on the screen, not one per row. Only _id and name come back.
    const ids = [...new Set([...todayRows, ...overdueRows, ...(next ? [next] : [])].map((a) => String(a.patientId)))];
    const users = ids.length ? await UserModel.find({ _id: { $in: ids } }).select("name").lean() : [];
    const names = new Map(users.map((u) => [String(u._id), u.name]));

    const count = (s: Row["status"]) => todayRows.filter((a) => a.status === s).length;

    return {
        date: today,
        today: {
            total: todayRows.length - count("cancelled"), // cancelled ones are not part of the day's work
            booked: count("booked"),
            completed: count("completed"),
            cancelled: count("cancelled"),
        },
        schedule: todayRows.filter((a) => a.status !== "cancelled").map((a) => toItem(a, names)),
        next: next ? toItem(next, names) : null,
        upcoming: { days: UPCOMING_DAYS, booked: upcoming },
        awaitingConsultation: {
            count: overdueCount,
            lookbackDays: OVERDUE_LOOKBACK_DAYS,
            items: overdueRows.map((a) => toItem(a, names)),
        },
        labs: { pendingResults: pendingLabs, completedLast7Days: recentLabs },
    };
}
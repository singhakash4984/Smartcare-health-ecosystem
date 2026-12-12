import { AppError } from "../../utils/app-error.js";
import { clinicNow } from "../../utils/clinic-time.js";
import type { AuthUser } from "../../utils/tokens.js";
import { AppointmentModel } from "../appointments/appointment.model.js";
import { recordAudit } from "../audit/audit.service.js";
import { RefreshSessionModel } from "../auth/refresh-session.model.js";
import { InvoiceModel } from "../billing/billing.model.js";
import { DoctorProfileModel } from "../doctors/doctor.model.js";
import { MedicineModel } from "../pharmacy/pharmacy.model.js";
import { UserModel } from "../users/user.model.js";
import { STAFF_ROLES, type Role } from "../users/user.constants.js";
import type { SetRoleInput, SetStatusInput } from "./admin.schema.js";

type UserRow = { _id: unknown; name: string; email: string; role: Role; isActive: boolean };

function toUser(u: UserRow) {
    return { id: String(u._id), name: u.name, email: u.email, role: u.role, isActive: u.isActive };
}

const userNotFound = () => AppError.notFound("User not found", { code: "USER_NOT_FOUND" });
const protectedAccount = () =>
    AppError.conflict("This account cannot be changed here", { code: "PROTECTED_ACCOUNT" });

// An audit row names a "subjectPatientId". For account changes it holds the TARGET USER's id.
async function audit(actor: AuthUser, action: "admin.user.status" | "admin.user.role", targetId: string, requestId?: string) {
    await recordAudit({
        actorId: actor.id,
        actorRole: actor.role,
        action,
        subjectPatientId: targetId,
        outcome: "allowed",
        view: "full",
        ...(requestId && { requestId }),
    });
}

export async function setUserStatus(actor: AuthUser, id: string, input: SetStatusInput, requestId?: string) {
    if (actor.role !== "admin") throw AppError.forbidden(); // fail closed
    if (id === actor.id) throw AppError.badRequest("You cannot change your own account", { code: "SELF_CHANGE" });

    // The filter IS the protection: admin accounts never match, whatever the caller sends.
    const updated = await UserModel.findOneAndUpdate(
        { _id: id, role: { $ne: "admin" } },
        { $set: { isActive: input.isActive } },
        { returnDocument: "after" },
    )
        .select("name email role isActive")
        .lean();

    if (!updated) {
        if (!(await UserModel.exists({ _id: id }))) throw userNotFound();
        throw protectedAccount();
    }

    // Deactivation must bite at the next refresh. The access token lives on for up to 15 minutes.
    if (!input.isActive) await RefreshSessionModel.deleteMany({ userId: id });

    await audit(actor, "admin.user.status", id, requestId);
    return toUser(updated);
}

export async function setUserRole(actor: AuthUser, id: string, input: SetRoleInput, requestId?: string) {
    if (actor.role !== "admin") throw AppError.forbidden();
    if (id === actor.id) throw AppError.badRequest("You cannot change your own account", { code: "SELF_CHANGE" });

    const target = await UserModel.findById(id).select("role").lean();
    if (!target) throw userNotFound();

    // Only staff move between staff roles. Patients and admins are never changed through this API.
    if (!(STAFF_ROLES as readonly string[]).includes(target.role)) throw protectedAccount();

    if (target.role === "doctor" && input.role !== "doctor") {
        const booked = await AppointmentModel.exists({ doctorId: id, status: "booked" });
        if (booked) {
            throw AppError.conflict("Doctor has booked appointments: cancel or reassign them first", {
                code: "HAS_BOOKINGS",
            });
        }
    }

    // Optimistic: only applies if the role is still what we just read.
    const updated = await UserModel.findOneAndUpdate(
        { _id: id, role: target.role },
        { $set: { role: input.role } },
        { returnDocument: "after", runValidators: true },
    )
        .select("name email role isActive")
        .lean();
    if (!updated) throw AppError.conflict("User was changed by someone else, reload and retry", { code: "CHANGED" });

    // The refresh path reads the role from the DB, so a revoked session picks up the new role.
    await RefreshSessionModel.deleteMany({ userId: id });

    await audit(actor, "admin.user.role", id, requestId);
    return toUser(updated);
}

export async function getStats(actor: AuthUser) {
    if (actor.role !== "admin") throw AppError.forbidden();

    const { date: today } = clinicNow();

    const [users, todayAppts, doctorsByDept, money, lowStock] = await Promise.all([
        UserModel.aggregate<{ _id: { role: string; active: boolean }; n: number }>([
            { $group: { _id: { role: "$role", active: "$isActive" }, n: { $sum: 1 } } },
        ]),
        AppointmentModel.aggregate<{ _id: string; n: number }>([
            { $match: { date: today } },
            { $group: { _id: "$status", n: { $sum: 1 } } },
        ]),
        DoctorProfileModel.aggregate<{ _id: string; n: number }>([
            { $group: { _id: "$department", n: { $sum: 1 } } },
            { $sort: { n: -1, _id: 1 } },
        ]),
        InvoiceModel.aggregate<{ _id: null; billedPaise: number; collectedPaise: number }>([
            { $match: { status: { $ne: "void" } } },
            { $group: { _id: null, billedPaise: { $sum: "$totalPaise" }, collectedPaise: { $sum: "$paidPaise" } } },
        ]),
        MedicineModel.countDocuments({ isActive: true, $expr: { $lte: ["$stock", "$reorderLevel"] } }),
    ]);

    const byRole: Record<string, { active: number; inactive: number }> = {};
    for (const r of users) {
        const slot = (byRole[r._id.role] ??= { active: 0, inactive: 0 });
        if (r._id.active) slot.active += r.n;
        else slot.inactive += r.n;
    }

    const m = money[0];
    return {
        date: today,
        usersByRole: byRole,
        appointmentsToday: Object.fromEntries(todayAppts.map((a) => [a._id, a.n])),
        doctorsByDepartment: Object.fromEntries(doctorsByDept.map((d) => [d._id, d.n])),
        // Integer paise. Formatting is the frontend's job.
        billing: {
            billedPaise: m?.billedPaise ?? 0,
            collectedPaise: m?.collectedPaise ?? 0,
            outstandingPaise: (m?.billedPaise ?? 0) - (m?.collectedPaise ?? 0),
        },
        lowStockMedicines: lowStock,
    };
}
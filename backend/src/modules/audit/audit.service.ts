import type { Types } from "mongoose";
import { AppError } from "../../utils/app-error.js";
import type { AuthUser } from "../../utils/tokens.js";
import type { Role } from "../users/user.constants.js";
import type { AuditAction } from "./audit.constants.js";
import { AuditLogModel, type AuditLog } from "./audit.model.js";
import type { AdminAuditQuery, MyAuditQuery } from "./audit.schema.js";

export type AuditEntry = {
    actorId: string;
    actorRole: Role;
    action: AuditAction;
    subjectPatientId?: string;
    outcome: "allowed" | "denied";
    view?: "full" | "demographics";
    requestId?: string;
};

/**
 * Awaited on purpose: if we cannot record an access, we do not grant it.
 * A failure here surfaces as a 500 through errorHandler.
 */
export async function recordAudit(entry: AuditEntry): Promise<void> {
    await AuditLogModel.create(entry);
}

type Row = AuditLog & { _id: Types.ObjectId };

// Patients learn WHO KIND of person looked, never which staff member.
function toPatientEntry(a: Row) {
    return {
        id: a._id.toString(),
        actorRole: a.actorRole,
        action: a.action,
        view: a.view ?? null,
        createdAt: a.createdAt,
    };
}

function toAdminEntry(a: Row) {
    return {
        id: a._id.toString(),
        actorId: a.actorId.toString(),
        actorRole: a.actorRole,
        action: a.action,
        subjectPatientId: a.subjectPatientId?.toString() ?? null,
        outcome: a.outcome,
        view: a.view ?? null,
        requestId: a.requestId ?? null,
        createdAt: a.createdAt,
    };
}

// Keyset cursor: "<createdAt ms>.<_id hex>". Offset paging over a growing log skips and repeats rows.
const encodeCursor = (a: Row) => Buffer.from(`${a.createdAt.getTime()}.${a._id.toString()}`).toString("base64url");

function decodeCursor(raw: string): { at: Date; id: string } {
    const m = /^(\d{10,16})\.([0-9a-f]{24})$/.exec(Buffer.from(raw, "base64url").toString());
    if (!m) throw AppError.badRequest("Invalid cursor", { code: "INVALID_CURSOR" });
    return { at: new Date(Number(m[1])), id: m[2]! };
}

function cursorFilter(raw: string | undefined) {
    if (!raw) return {};
    const { at, id } = decodeCursor(raw);
    return { $or: [{ createdAt: { $lt: at } }, { createdAt: at, _id: { $lt: id } }] };
}

async function page<T>(filter: object, limit: number, map: (r: Row) => T) {
    // Fetch one extra row to learn whether another page exists.
    const rows = await AuditLogModel.find(filter)
        .sort({ createdAt: -1, _id: -1 })
        .limit(limit + 1)
        .lean();
    const hasMore = rows.length > limit;
    const items = hasMore ? rows.slice(0, limit) : rows;
    const last = items[items.length - 1];
    return { items: items.map(map), nextCursor: hasMore && last ? encodeCursor(last) : null, limit };
}

/** A patient's own access history. Allowed attempts only: denied probes are noise to them. */
export async function listMyAudit(actor: AuthUser, query: MyAuditQuery) {
    if (actor.role !== "patient") throw AppError.forbidden(); // fail closed
    const filter = {
        subjectPatientId: actor.id,
        outcome: "allowed",
        // The patient's own history views are not "someone accessing their record" in a useful sense.
        action: { $ne: "audit.read" },
        ...cursorFilter(query.cursor),
    };
    return page(filter, query.limit, toPatientEntry);
}

// The clinic has no DST (fixed +05:30), so these day bounds are exact instants.
const dayStart = (d: string) => new Date(`${d}T00:00:00+05:30`);
const dayEnd = (d: string) => new Date(`${d}T23:59:59.999+05:30`);

export async function listAudit(actor: AuthUser, query: AdminAuditQuery, requestId?: string) {
    if (actor.role !== "admin") throw AppError.forbidden(); // fail closed

    // Reading the log is itself recorded, BEFORE answering. If this throws, no data leaves.
    await recordAudit({
        actorId: actor.id,
        actorRole: actor.role,
        action: "audit.read",
        ...(query.patientId && { subjectPatientId: query.patientId }),
        outcome: "allowed",
        view: "full",
        ...(requestId && { requestId }),
    });

    const filter = {
        ...(query.patientId && { subjectPatientId: query.patientId }),
        ...(query.actorId && { actorId: query.actorId }),
        ...(query.action && { action: query.action }),
        ...(query.outcome && { outcome: query.outcome }),
        ...((query.from || query.to) && {
            createdAt: {
                ...(query.from && { $gte: dayStart(query.from) }),
                ...(query.to && { $lte: dayEnd(query.to) }),
            },
        }),
        ...cursorFilter(query.cursor),
    };
    return page(filter, query.limit, toAdminEntry);
}
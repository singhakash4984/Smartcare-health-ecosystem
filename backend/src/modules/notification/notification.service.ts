import type { Types } from "mongoose";
import { AppError } from "../../utils/app-error.js";
import type { AuthUser } from "../../utils/tokens.js";
import type { NotificationType } from "./notification.constants.js";
import { NotificationModel, type Notification } from "./notification.model.js";
import type { ListNotificationsQuery } from "./notification.schema.js";

type Row = Notification & { _id: Types.ObjectId };

function toNotification(n: Row) {
    return {
        id: n._id.toString(),
        type: n.type,
        title: n.title,
        body: n.body,
        ref: n.ref ?? null,
        read: n.readAt != null,
        createdAt: n.createdAt,
    };
}

export type NewNotification = {
    userId: string;
    type: NotificationType;
    title: string;
    body: string;
    ref?: string;
    dedupeKey: string;
};

/**
 * Server-side only: no HTTP route calls this. Idempotent: a duplicate event is a silent no-op.
 * Returns true if a notification was created. Callers must treat failure as non-fatal:
 * a failed reminder must never fail a booking.
 */
export async function notify(n: NewNotification): Promise<boolean> {
    const res = await NotificationModel.updateOne(
        { userId: n.userId, dedupeKey: n.dedupeKey },
        {
            $setOnInsert: {
                type: n.type,
                title: n.title,
                body: n.body,
                ...(n.ref && { ref: n.ref }),
            },
        },
        { upsert: true },
    );
    return res.upsertedCount === 1;
}

export async function listNotifications(actor: AuthUser, query: ListNotificationsQuery) {
    // The scope IS the policy: you only ever see your own.
    const { unread, page, limit } = query;
    const filter = { userId: actor.id, ...(unread && { readAt: { $exists: false } }) };

    const [rows, total, unreadCount] = await Promise.all([
        NotificationModel.find(filter)
            .sort({ createdAt: -1, _id: -1 })
            .skip((page - 1) * limit)
            .limit(limit)
            .lean(),
        NotificationModel.countDocuments(filter),
        NotificationModel.countDocuments({ userId: actor.id, readAt: { $exists: false } }),
    ]);
    return {
        items: rows.map(toNotification),
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
        unreadCount,
    };
}

export async function markRead(actor: AuthUser, id: string, now: Date = new Date()) {
    // Ownership in the query; idempotent: re-reading an already-read one keeps its first readAt.
    const updated = await NotificationModel.findOneAndUpdate(
        { _id: id, userId: actor.id },
        [{ $set: { readAt: { $ifNull: ["$readAt", now] } } }],
        { returnDocument: "after" },
    ).lean();
    if (!updated) throw AppError.notFound("Notification not found", { code: "NOTIFICATION_NOT_FOUND" });
    return toNotification(updated);
}

export async function markAllRead(actor: AuthUser, now: Date = new Date()) {
    const res = await NotificationModel.updateMany(
        { userId: actor.id, readAt: { $exists: false } },
        { $set: { readAt: now } },
    );
    return { updated: res.modifiedCount };
}
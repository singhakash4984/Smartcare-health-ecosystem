export const NOTIFICATION_TYPES = [
    "appointment.booked",
    "appointment.reminder",
    "appointment.cancelled",
    "lab.result.ready",
    "invoice.created",
    "payment.received",
    "followup.due",
] as const;
export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

export const REMINDER_WINDOW_HOURS = 24;
// A follow-up alert goes out when the advised date is today or at most this many days away.
export const FOLLOW_UP_WINDOW_DAYS = 2;
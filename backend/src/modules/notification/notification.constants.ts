export const NOTIFICATION_TYPES = [
    "appointment.booked",
    "appointment.reminder",
    "appointment.cancelled",
    "lab.result.ready",
    "invoice.created",
] as const;
export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

export const REMINDER_WINDOW_HOURS = 24;
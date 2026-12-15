export const APPOINTMENT_STATUSES = ["booked", "cancelled", "completed"] as const;
export type AppointmentStatus = (typeof APPOINTMENT_STATUSES)[number];

export const REASON_MAX_LENGTH = 500;
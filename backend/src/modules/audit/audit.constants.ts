// One list, used by the model enum, the service type and the query schema.
export const AUDIT_ACTIONS = [
  "patient.profile.read",
  "patient.profile.write",
  "consultation.create",
  "consultation.read",
  "consultation.list",
  "invoice.create",
  "invoice.read",
  "invoice.list",
  "payment.record",
  "audit.read",
  "prescription.read",
  "prescription.dispense",
  "admin.user.status",
  "admin.user.role",
  "lab.order.create",
  "lab.order.read",
  "lab.order.list",
  "lab.queue.read",
  "lab.result.record",
  "appointment.book.staff",
  "appointment.reschedule.staff",
  "appointment.cancel.staff",
  "payment.list",
  "receipt.read",
  "finance.summary.read",
] as const;
export type AuditAction = (typeof AUDIT_ACTIONS)[number];

export const AUDIT_OUTCOMES = ["allowed", "denied"] as const;
export const AUDIT_VIEWS = ["full", "demographics"] as const;

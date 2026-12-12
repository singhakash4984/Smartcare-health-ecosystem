import type { Role } from "../users/user.constants.js";
import { AuditLogModel } from "./audit.model.js";

export type AuditEntry = {
  actorId: string;
  actorRole: Role;
  action:
    | "patient.profile.read"
    | "patient.profile.write"
    | "patient.profile.read"
    | "patient.profile.write"
    | "consultation.create"
    | "consultation.read"
    | "consultation.list"
    | "invoice.create"
    | "invoice.read"
    | "invoice.list"
    | "payment.record" ;
  subjectPatientId: string;
  outcome: "allowed" | "denied";
  view?: "full" | "demographics";
  requestId?: string;
};

/**
 * Awaited on purpose: if we cannot record an access, we do not grant it.
 * A failure here surfaces as a 500 through errorHandler.
 * Hardening still owed: this collection must be write-only for the app's DB user.
 */
export async function recordAudit(entry: AuditEntry): Promise<void> {
  await AuditLogModel.create(entry);
}

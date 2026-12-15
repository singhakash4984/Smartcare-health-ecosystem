import { z } from "zod";
import { dateField, objectId } from "../../utils/schema.js";
import { AUDIT_ACTIONS, AUDIT_OUTCOMES } from "./audit.constants.js";

const intParam = z.string().regex(/^\d{1,6}$/, "Expected a whole number").transform(Number);
// Opaque to clients. The service decodes and validates it.
const cursor = z.string().regex(/^[A-Za-z0-9_-]{1,80}$/, "Invalid cursor");

export const myAuditQuerySchema = z.strictObject({
    cursor: cursor.optional(),
    limit: intParam.pipe(z.number().int().min(1).max(50)).default(20),
});

export const adminAuditQuerySchema = z
    .strictObject({
        patientId: objectId.optional(),
        actorId: objectId.optional(),
        action: z.enum(AUDIT_ACTIONS).optional(),
        outcome: z.enum(AUDIT_OUTCOMES).optional(),
        from: dateField.optional(),
        to: dateField.optional(),
        cursor: cursor.optional(),
        limit: intParam.pipe(z.number().int().min(1).max(100)).default(50),
    })
    .refine((q) => q.patientId !== undefined || q.actorId !== undefined, {
        path: ["patientId"],
        message: "Provide patientId or actorId",
    })
    // String comparison is valid: dateField guarantees zero-padded YYYY-MM-DD.
    .refine((q) => !q.from || !q.to || q.from <= q.to, { path: ["to"], message: "to must not be before from" });

export type MyAuditQuery = z.infer<typeof myAuditQuerySchema>;
export type AdminAuditQuery = z.infer<typeof adminAuditQuerySchema>;
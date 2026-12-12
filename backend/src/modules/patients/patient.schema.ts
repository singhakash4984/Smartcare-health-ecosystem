import { z } from "zod";
import { clinicNow } from "../../utils/clinic-time.js";
import { dateField, objectId } from "../../utils/schema.js";
import {
    BLOOD_GROUPS,
    GENDERS,
    MAX_LIST_ITEM_LENGTH,
    MAX_LIST_ITEMS,
    PHONE_RE,
    PINCODE_RE,
} from "./patient.constants.js";

const shortList = z
    .array(z.string().trim().min(1).max(MAX_LIST_ITEM_LENGTH))
    .max(MAX_LIST_ITEMS)
    .default([]);

export const patientParamsSchema = z.strictObject({ userId: objectId });

// PUT semantics: this is the WHOLE profile. Omitted optional fields are cleared (see service).
export const upsertPatientProfileSchema = z.strictObject({
    dateOfBirth: dateField
        .refine((d) => d >= "1900-01-01", "dateOfBirth is too far in the past")
        // String comparison is valid: dateField guarantees zero-padded YYYY-MM-DD.
        .refine((d) => d <= clinicNow().date, "dateOfBirth cannot be in the future"),
    gender: z.enum(GENDERS),
    phone: z.string().trim().regex(PHONE_RE, "Invalid phone number"),
    bloodGroup: z.enum(BLOOD_GROUPS).optional(),
    allergies: shortList,
    chronicConditions: shortList,
    address: z
        .strictObject({
            line1: z.string().trim().min(1).max(120),
            city: z.string().trim().min(1).max(60),
            state: z.string().trim().min(1).max(60),
            pincode: z.string().trim().regex(PINCODE_RE, "Pincode must be 6 digits"),
        })
        .optional(),
    emergencyContact: z
        .strictObject({
            name: z.string().trim().min(1).max(60),
            phone: z.string().trim().regex(PHONE_RE, "Invalid phone number"),
            relation: z.string().trim().min(1).max(30),
        })
        .optional(),
});

export type UpsertPatientProfileInput = z.infer<typeof upsertPatientProfileSchema>;
export { patientParamsSchema as patientIdParamsSchema };
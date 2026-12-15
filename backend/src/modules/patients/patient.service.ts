import type { Types } from "mongoose";
import { AppError } from "../../utils/app-error.js";
import type { AuthUser } from "../../utils/tokens.js";
import { recordAudit } from "../audit/audit.service.js";
import { UserModel } from "../users/user.model.js";
import { resolveAccess, type PatientView } from "./patient.access.js";
import { PatientProfileModel, type PatientProfile } from "./patient.model.js";
import type { UpsertPatientProfileInput } from "./patient.schema.js";

type Row = PatientProfile & { _id: Types.ObjectId };
type Identity = { name: string; email: string };

// Optional sections that PUT clears when the client omits them.
const OPTIONAL_KEYS = ["bloodGroup", "address", "emergencyContact"] as const;

// Allowlist DTO. Demographics is the SAFE default: clinical fields are added only for "full".
function toPatient(userId: string, who: Identity, p: Row | null, view: PatientView) {
    const base = {
        id: userId,
        name: who.name,
        email: who.email,
        profileComplete: p !== null,
        phone: p?.phone ?? null,
        gender: p?.gender ?? null,
        dateOfBirth: p?.dateOfBirth ?? null,
    };
    if (view === "demographics") return base;

    return {
        ...base,
        bloodGroup: p?.bloodGroup ?? null,
        allergies: p?.allergies ?? [],
        chronicConditions: p?.chronicConditions ?? [],
        address: p?.address ?? null,
        emergencyContact: p?.emergencyContact ?? null,
    };
}

const activePatient = (userId: string) =>
    UserModel.findOne({ _id: userId, role: "patient", isActive: true }).select("name email").lean();

export async function getPatient(actor: AuthUser, patientId: string, requestId?: string) {
    const view = await resolveAccess(actor, patientId);

    // Audit BEFORE answering, denied attempts included. If this throws, no data leaves.
    await recordAudit({
        actorId: actor.id,
        actorRole: actor.role,
        action: "patient.profile.read",
        subjectPatientId: patientId,
        outcome: view ? "allowed" : "denied",
        ...(view && { view }),
        ...(requestId && { requestId }),
    });

    // 404, not 403: a stranger must not learn which patient ids exist.
    if (!view) throw AppError.notFound("Patient not found", { code: "PATIENT_NOT_FOUND" });

    const who = await activePatient(patientId);
    if (!who) throw AppError.notFound("Patient not found", { code: "PATIENT_NOT_FOUND" });

    const profile = await PatientProfileModel.findOne({ userId: patientId }).lean();
    return toPatient(patientId, who, profile, view);
}

export async function upsertMyProfile(actor: AuthUser, input: UpsertPatientProfileInput, requestId?: string) {
    const who = await activePatient(actor.id);
    if (!who) throw AppError.unauthorized("Account not found or disabled", { code: "ACCOUNT_DISABLED" });

    const unset = Object.fromEntries(OPTIONAL_KEYS.filter((k) => input[k] === undefined).map((k) => [k, ""]));

    const profile = await PatientProfileModel.findOneAndUpdate(
        { userId: actor.id },
        {
            $set: { ...input },
            ...(Object.keys(unset).length > 0 && { $unset: unset }),
        },
        { upsert: true, returnDocument: "after", runValidators: true, setDefaultsOnInsert: true },
    ).lean();
    if (!profile) throw AppError.internal("Profile upsert returned no document");

    await recordAudit({
        actorId: actor.id,
        actorRole: actor.role,
        action: "patient.profile.write",
        subjectPatientId: actor.id,
        outcome: "allowed",
        view: "full",
        ...(requestId && { requestId }),
    });

    return toPatient(actor.id, who, profile, "full");
}
import { AppointmentModel } from "../appointments/appointment.model.js";
import type { AuthUser } from "../../utils/tokens.js";

export type PatientView = "full" | "demographics";

/**
 * THE access policy for patient data. One function, so the rules are auditable in one place.
 * Returns the level of detail the actor may see, or null for "no access".
 * Fails closed: any role not listed here gets null, present or future.
 */
export async function resolveAccess(actor: AuthUser, patientId: string): Promise<PatientView | null> {
    switch (actor.role) {
        case "patient":
            return actor.id === patientId ? "full" : null;

        case "doctor": {
            // The relationship grants access: an appointment (booked or completed) with this patient.
            // A cancelled appointment is not a treatment relationship.
            const treating = await AppointmentModel.exists({
                doctorId: actor.id,
                patientId,
                status: { $in: ["booked", "completed"] },
            });
            return treating ? "full" : null;
        }

        case "receptionist":
        case "admin":
            return "demographics"; // registration and coordination, never clinical detail

        default:
            return null; // lab, pharmacist, and any role added later, until the matrix says otherwise
    }
}
export const ROLES = ["patient", "doctor", "receptionist", "lab", "pharmacist", "admin"] as const;
export const STAFF_ROLES = ["doctor", "receptionist", "lab", "pharmacist"] as const;
export type Role = (typeof ROLES)[number];
export const DEPARTMENTS = [
    "general-medicine",
    "cardiology",
    "dermatology",
    "orthopedics",
    "pediatrics",
    "gynecology",
    "neurology",
    "ent",
    "ophthalmology",
    "psychiatry",
] as const;

export type Department = (typeof DEPARTMENTS)[number];
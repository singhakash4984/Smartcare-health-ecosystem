export const MAX_PRESCRIPTIONS = 20;

export const LIMITS = {
    symptoms: 1000,
    diagnosis: 500,
    notes: 4000,
    treatmentPlan: 2000,
    medicine: 100,
    dosage: 60,
    frequency: 60,
    instructions: 200,
    maxDurationDays: 365,
} as const;
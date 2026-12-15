export const LAB_STATUSES = ["ordered", "sample_collected", "completed"] as const;
export const RESULT_FLAGS = ["normal", "low", "high", "abnormal"] as const;

export const MAX_RESULT_ITEMS = 30;

export const LIMITS = {
    testName: 100,
    notes: 500,
    parameter: 80,
    value: 40,
    unit: 20,
    referenceRange: 60,
    summary: 1000,
} as const;
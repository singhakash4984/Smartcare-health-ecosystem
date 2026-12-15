import { z } from "zod";
import { objectId } from "../../utils/schema.js";
import { LAB_STATUSES, LIMITS, MAX_RESULT_ITEMS, RESULT_FLAGS } from "./lab.constants.js";

const intParam = z.string().regex(/^\d{1,6}$/, "Expected a whole number").transform(Number);

// doctorId and patientId are absent on purpose: the service derives them from the consultation.
export const createOrderSchema = z.strictObject({
    consultationId: objectId,
    testName: z.string().trim().min(2).max(LIMITS.testName),
    notes: z.string().trim().min(1).max(LIMITS.notes).optional(),
});

const resultItem = z.strictObject({
    parameter: z.string().trim().min(1).max(LIMITS.parameter),
    value: z.string().trim().min(1).max(LIMITS.value),
    unit: z.string().trim().min(1).max(LIMITS.unit).optional(),
    referenceRange: z.string().trim().min(1).max(LIMITS.referenceRange).optional(),
    flag: z.enum(RESULT_FLAGS).optional(),
});

export const recordResultsSchema = z.strictObject({
    results: z.array(resultItem).min(1).max(MAX_RESULT_ITEMS),
    summary: z.string().trim().min(1).max(LIMITS.summary).optional(),
});

export const orderParamsSchema = z.strictObject({ id: objectId });

export const queueQuerySchema = z.strictObject({
    status: z.enum(["ordered", "sample_collected"]).optional(),
    page: intParam.pipe(z.number().int().min(1).max(500)).default(1),
    limit: intParam.pipe(z.number().int().min(1).max(100)).default(25),
});

export const mineQuerySchema = z.strictObject({
    status: z.enum(LAB_STATUSES).optional(),
    page: intParam.pipe(z.number().int().min(1).max(500)).default(1),
    limit: intParam.pipe(z.number().int().min(1).max(50)).default(20),
});

export type CreateOrderInput = z.infer<typeof createOrderSchema>;
export type RecordResultsInput = z.infer<typeof recordResultsSchema>;
export type QueueQuery = z.infer<typeof queueQuerySchema>;
export type MineQuery = z.infer<typeof mineQuerySchema>;
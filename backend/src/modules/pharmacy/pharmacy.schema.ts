import { z } from "zod";
import { objectId } from "../../utils/schema.js";
import { MAX_DISPENSE, MAX_STOCK, MEDICINE_UNITS } from "./pharmacy.constants.js";

const intParam = z.string().regex(/^\d{1,6}$/, "Expected a whole number").transform(Number);

export const createMedicineSchema = z.strictObject({
    name: z.string().trim().min(2).max(100),
    unit: z.enum(MEDICINE_UNITS),
    stock: z.number().int().min(0).max(MAX_STOCK).default(0),
    reorderLevel: z.number().int().min(0).max(MAX_STOCK).default(0),
    pricePaise: z.number().int().min(0).max(100_000_000),
});

export const restockSchema = z.strictObject({ quantity: z.number().int().min(1).max(MAX_STOCK) });

export const dispenseSchema = z.strictObject({
    medicineId: objectId,
    quantity: z.number().int().min(1).max(MAX_DISPENSE),
});

export const medicineParamsSchema = z.strictObject({ id: objectId });
export const consultationParamsSchema = z.strictObject({ consultationId: objectId });
export const dispenseParamsSchema = z.strictObject({
    consultationId: objectId,
    itemIndex: intParam.pipe(z.number().int().min(0).max(19)),
});

export const listMedicinesQuerySchema = z.strictObject({
    q: z.string().trim().min(1).max(60).optional(),
    lowStock: z.enum(["true", "false"]).transform((v) => v === "true").optional(),
    page: intParam.pipe(z.number().int().min(1).max(500)).default(1),
    limit: intParam.pipe(z.number().int().min(1).max(100)).default(25),
});

export type CreateMedicineInput = z.infer<typeof createMedicineSchema>;
export type DispenseInput = z.infer<typeof dispenseSchema>;
export type ListMedicinesQuery = z.infer<typeof listMedicinesQuerySchema>;
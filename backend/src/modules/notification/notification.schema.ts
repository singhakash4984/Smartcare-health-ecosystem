import { z } from "zod";
import { objectId } from "../../utils/schema.js";

const intParam = z.string().regex(/^\d{1,6}$/, "Expected a whole number").transform(Number);

export const notificationParamsSchema = z.strictObject({ id: objectId });

export const listNotificationsQuerySchema = z.strictObject({
    unread: z.enum(["true", "false"]).transform((v) => v === "true").optional(),
    page: intParam.pipe(z.number().int().min(1).max(500)).default(1),
    limit: intParam.pipe(z.number().int().min(1).max(50)).default(20),
});

export type ListNotificationsQuery = z.infer<typeof listNotificationsQuerySchema>;
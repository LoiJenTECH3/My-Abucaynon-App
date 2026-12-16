import type { Request } from "express";
import { z } from "zod";

import { errors } from "./errors";

const idempotencyKeySchema = z.string().trim().min(8).max(100);

/**
 * The required `Idempotency-Key` header of a create endpoint. The service stores
 * it on the created row (unique per user), so a retry returns that row instead
 * of making a second one.
 */
export function idempotencyKey(req: Request): string {
  const key = idempotencyKeySchema.safeParse(req.header("idempotency-key"));
  if (!key.success) throw errors.validation({ fields: { "Idempotency-Key": "validation.required" } });
  return key.data;
}

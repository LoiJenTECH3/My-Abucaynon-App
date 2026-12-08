import { z } from "zod";

import { DEFAULT_PAGE_SIZE, MAX_PAGE_SIZE } from "../constants";

/**
 * Error shape for every API error (AGENTS.md). `message_key` is an i18n key the
 * app translates; the API never sends user-facing English text.
 */
export const apiErrorSchema = z.object({
  error: z.object({
    code: z.string(),
    message_key: z.string(),
    details: z.unknown().optional(),
  }),
});
export type ApiErrorBody = z.infer<typeof apiErrorSchema>;

export const ERROR_CODES = {
  UNAUTHENTICATED: "UNAUTHENTICATED",
  FORBIDDEN: "FORBIDDEN",
  NOT_VERIFIED: "NOT_VERIFIED",
  CONSENT_REQUIRED: "CONSENT_REQUIRED",
  PROFILE_REQUIRED: "PROFILE_REQUIRED",
  VALIDATION: "VALIDATION",
  NOT_FOUND: "NOT_FOUND",
  CONFLICT: "CONFLICT",
  BOOKING_CONFLICT: "BOOKING_CONFLICT",
  RATE_LIMITED: "RATE_LIMITED",
  SERVICE_UNAVAILABLE: "SERVICE_UNAVAILABLE",
  INTERNAL: "INTERNAL",
} as const;
export type ErrorCode = (typeof ERROR_CODES)[keyof typeof ERROR_CODES];

/** Cursor pagination query (`?cursor=&limit=20`). */
export const pageQuerySchema = z.object({
  cursor: z.string().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(MAX_PAGE_SIZE).default(DEFAULT_PAGE_SIZE),
});
export type PageQuery = z.infer<typeof pageQuerySchema>;

export function pageSchema<T extends z.ZodType>(item: T) {
  return z.object({ items: z.array(item), nextCursor: z.string().nullable() });
}
export type Page<T> = { items: T[]; nextCursor: string | null };

/** ISO-8601 timestamp as sent over JSON. */
export const isoDateTime = z.iso.datetime({ offset: true });

import { z } from "zod";

import { PUROK_COUNT } from "../constants";
import { ROLE_KEYS } from "../permissions";
import { isoDateTime, pageQuerySchema, pageSchema } from "./common";
import { profileSchema } from "./me";

/**
 * Queue counts for the staff dashboard. A count is null when the caller lacks the
 * permission for that queue, so the app hides the tile instead of showing 0.
 */
export const staffSummarySchema = z.object({
  /** requests.process: Submitted + Under Review. */
  requestsPending: z.number().int().nonnegative().nullable(),
  /** reports.assign: Received (not yet assigned). */
  reportsUnassigned: z.number().int().nonnegative().nullable(),
  /** reports.handle_assigned: Assigned + In Progress reports assigned to the caller. */
  reportsAssignedToMe: z.number().int().nonnegative().nullable(),
  /** bookings.process: Pending. */
  bookingsPending: z.number().int().nonnegative().nullable(),
  /** residents.verify: residents with a profile who are not verified yet. */
  residentsToVerify: z.number().int().nonnegative().nullable(),
});
export type StaffSummary = z.infer<typeof staffSummarySchema>;

/** One 7-day window of document turnaround: Submitted → first Ready for Pickup, in hours. */
const turnaroundWindowSchema = z.object({
  /** null when no request became ready in the window. */
  medianHours: z.number().nonnegative().nullable(),
  count: z.number().int().nonnegative(),
});

/** analytics.view: the last 7 days against the 7 days before them. */
export const requestTurnaroundSchema = z.object({
  current: turnaroundWindowSchema,
  previous: turnaroundWindowSchema,
});
export type RequestTurnaround = z.infer<typeof requestTurnaroundSchema>;

// ── Residents directory and verification (Sprint 2) ─────────────────

/** IDs staff may accept at the hall. Only the type and last 4 characters are recorded (audit trail). */
export const ID_TYPES = [
  "philsys",
  "drivers_license",
  "passport",
  "umid",
  "sss",
  "postal",
  "voters",
  "prc",
  "senior_citizen",
  "pwd",
  "student",
  "other",
] as const;
export type IdType = (typeof ID_TYPES)[number];

/** `GET /v1/staff/residents`: search by name, filter by purok and verified status. */
export const residentsQuerySchema = pageQuerySchema.extend({
  q: z.string().trim().max(80).optional().transform((v) => (v ? v : undefined)),
  purokId: z.coerce.number().int().min(1).max(PUROK_COUNT).optional(),
  verified: z.enum(["true", "false"]).optional().transform((v) => (v === undefined ? undefined : v === "true")),
});
export type ResidentsQuery = z.input<typeof residentsQuerySchema>;

/** A directory row: just enough to find the resident (no contact details or birthdate). */
export const residentListItemSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  purokName: z.string(),
  verified: z.boolean(),
  createdAt: isoDateTime,
});
export type ResidentListItem = z.infer<typeof residentListItemSchema>;
export const residentsPageSchema = pageSchema(residentListItemSchema);

/** The full record. Opening it writes a `view` audit entry (resident PII). */
export const residentDetailSchema = profileSchema.extend({
  id: z.uuid(),
  email: z.string().nullable(),
  role: z.enum(ROLE_KEYS),
  verifiedAt: isoDateTime.nullable(),
  verifiedByName: z.string().nullable(),
  /** Flagged users can't send reports. */
  flaggedAt: isoDateTime.nullable(),
  flagReason: z.string().nullable(),
  createdAt: isoDateTime,
});
export type ResidentDetail = z.infer<typeof residentDetailSchema>;

/** `POST /v1/staff/residents/:id/verify`. */
export const verifyResidentSchema = z.object({
  idType: z.enum(ID_TYPES, "validation.required"),
  idLast4: z
    .string()
    .trim()
    .regex(/^[A-Za-z0-9]{4}$/, "validation.idLast4")
    .transform((v) => v.toUpperCase()),
});
export type VerifyResidentInput = z.input<typeof verifyResidentSchema>;
export type VerifyResidentData = z.output<typeof verifyResidentSchema>;

import { z } from "zod";

/**
 * Queue counts for the staff dashboard. A count is null when the caller lacks the
 * permission for that queue, so the app hides the tile instead of showing 0.
 */
export const staffSummarySchema = z.object({
  /** requests.process: Submitted + Under Review. */
  requestsPending: z.number().int().nonnegative().nullable(),
  /** reports.assign: Received (not yet assigned). */
  reportsUnassigned: z.number().int().nonnegative().nullable(),
  /** bookings.process: Pending. */
  bookingsPending: z.number().int().nonnegative().nullable(),
  /** residents.verify: residents with a profile who are not verified yet. */
  residentsToVerify: z.number().int().nonnegative().nullable(),
});
export type StaffSummary = z.infer<typeof staffSummarySchema>;

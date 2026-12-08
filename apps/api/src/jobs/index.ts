import type { Database } from "@abucaynon/db";

import { createDeleteClerkUser } from "./delete-clerk-user";
import { createExpirePendingBookings } from "./expire-pending-bookings";
import { createSyncClerkUser } from "./sync-clerk-user";

export { inngest } from "./client";

/** Every Inngest function the API serves at /api/inngest. */
export function createJobs(db: Database) {
  return [createSyncClerkUser(db), createDeleteClerkUser(db), createExpirePendingBookings(db)];
}

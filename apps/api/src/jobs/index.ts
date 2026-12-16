import type { Database } from "@abucaynon/db";

import { createExpoPushSender, type PushSender } from "../lib/push";

import { createDeleteClerkUser } from "./delete-clerk-user";
import { createExpirePendingBookings } from "./expire-pending-bookings";
import { createBroadcastUrgentAnnouncement, createCheckPushReceipts, createDispatchNotifications } from "./push";
import { createSyncClerkUser } from "./sync-clerk-user";

export { inngest } from "./client";

/** Every Inngest function the API serves at /api/inngest. */
export function createJobs(db: Database, push: PushSender = createExpoPushSender(process.env.EXPO_ACCESS_TOKEN)) {
  return [
    createSyncClerkUser(db),
    createDeleteClerkUser(db),
    createExpirePendingBookings(db),
    createDispatchNotifications(db, push),
    createCheckPushReceipts(db, push),
    createBroadcastUrgentAnnouncement(db, push),
  ];
}

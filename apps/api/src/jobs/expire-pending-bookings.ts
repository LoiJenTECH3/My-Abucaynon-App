import type { Database } from "@abucaynon/db";

import { expirePendingBookings } from "../modules/bookings/service";
import { inngest } from "./client";

/**
 * Every 15 minutes (Manila time): Pending bookings older than 48h expire and
 * release their slot or items (SPEC §3D). The update only touches rows that
 * are still Pending, so a retried step is harmless; the singleton setting
 * keeps two runs from overlapping.
 */
export function createExpirePendingBookings(db: Database) {
  return inngest.createFunction(
    {
      id: "expire-pending-bookings",
      singleton: { mode: "skip" },
      triggers: [{ cron: "TZ=Asia/Manila */15 * * * *" }],
    },
    async ({ step }) => {
      const expired = await step.run("expire", () => expirePendingBookings(db));
      return { expired };
    },
  );
}

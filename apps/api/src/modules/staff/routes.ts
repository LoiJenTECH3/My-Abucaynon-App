import { bookings, documentRequests, profiles, reports, users, type Database } from "@abucaynon/db";
import { STAFF_PERMISSIONS, type StaffSummary } from "@abucaynon/shared";
import { and, count, eq, inArray, isNull, type SQL } from "drizzle-orm";
import type { PgTable } from "drizzle-orm/pg-core";
import { Router } from "express";

import { currentUser, requireAnyPermission } from "../../middleware/auth";

/**
 * Staff area API. Every route needs at least one staff permission, and each
 * piece of data is checked against its own permission key again.
 */
export function staffRoutes(db: Database) {
  const router = Router();
  router.use(requireAnyPermission(STAFF_PERMISSIONS));

  /** Queue counts only: no resident PII, so no audit entry is needed. */
  router.get("/summary", async (req, res) => {
    const { permissions } = currentUser(req);
    const can = (key: (typeof permissions)[number]) => permissions.includes(key);
    const total = async (table: PgTable, where: SQL | undefined) => {
      const [row] = await db.select({ n: count() }).from(table).where(where);
      return row?.n ?? 0;
    };

    const [requestsPending, reportsUnassigned, bookingsPending, residentsToVerify] = await Promise.all([
      can("requests.process")
        ? total(documentRequests, inArray(documentRequests.status, ["submitted", "under_review"]))
        : null,
      can("reports.assign") ? total(reports, eq(reports.status, "received")) : null,
      can("bookings.process") ? total(bookings, eq(bookings.status, "pending")) : null,
      can("residents.verify")
        ? db
            .select({ n: count() })
            .from(users)
            .innerJoin(profiles, eq(profiles.userId, users.id))
            .where(and(isNull(users.verifiedAt), isNull(users.deletedAt)))
            .then(([row]) => row?.n ?? 0)
        : null,
    ]);

    const body: StaffSummary = { requestsPending, reportsUnassigned, bookingsPending, residentsToVerify };
    res.json(body);
  });

  return router;
}

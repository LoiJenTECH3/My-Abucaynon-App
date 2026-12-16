import { activityReminders, deviceTokens, notifications, profiles, roles, users, type Database } from "@abucaynon/db";
import { eq } from "drizzle-orm";

import { audit } from "../lib/audit";
import { inngest } from "./client";
import { clerkUserDeleted, perClerkUser } from "./events";

export type ScrubResult = { userId: string; status: "scrubbed" | "already_deleted" | "tombstone" };

/**
 * Account deletion (SPEC §3G, RA 10173). In one transaction:
 * - erases personal data: the profile, the inbox, reminders, and the email
 *   on `users`;
 * - keeps requests, reports and bookings against the row's uuid (the pseudonymous
 *   ID), so records and analytics survive;
 * - sets `deleted_at`, which makes the API refuse the account from then on;
 * - writes an audit entry with no personal data in it.
 *
 * The Clerk id stays on the row so a retried or late webhook finds it again. When
 * Clerk deletes someone we never stored, a tombstone row is written so a late
 * `user.created` can't create them afterwards. Safe to run twice.
 */
export async function scrubClerkUser(db: Database, clerkUserId: string): Promise<ScrubResult> {
  return db.transaction(async (tx) => {
    const [row] = await tx
      .select({ id: users.id, deletedAt: users.deletedAt })
      .from(users)
      .where(eq(users.clerkUserId, clerkUserId))
      .for("update");

    if (!row) {
      const [resident] = await tx.select({ id: roles.id }).from(roles).where(eq(roles.key, "resident"));
      if (!resident) throw new Error("Resident role missing: run `pnpm db:seed`");
      const [created] = await tx
        .insert(users)
        .values({ clerkUserId, roleId: resident.id, deletedAt: new Date() })
        .returning({ id: users.id });
      if (!created) throw new Error("tombstone insert returned no row");
      return { userId: created.id, status: "tombstone" };
    }
    if (row.deletedAt) return { userId: row.id, status: "already_deleted" };

    await tx.delete(profiles).where(eq(profiles.userId, row.id));
    await tx.delete(notifications).where(eq(notifications.userId, row.id));
    await tx.delete(activityReminders).where(eq(activityReminders.userId, row.id));
    await tx.delete(deviceTokens).where(eq(deviceTokens.userId, row.id));
    await tx
      .update(users)
      .set({ email: null, locale: null, deletedAt: new Date() })
      .where(eq(users.id, row.id));
    // Images in ImageKit owned by the user are deleted here once uploads exist (Sprint 5+).
    await audit(tx, { actorId: null, action: "user.deleted", entityType: "user", entityId: row.id });
    return { userId: row.id, status: "scrubbed" };
  });
}

/** Background job: Clerk `user.deleted` → personal data scrubbed in Neon. */
export function createDeleteClerkUser(db: Database) {
  return inngest.createFunction(
    { id: "delete-clerk-user", triggers: [clerkUserDeleted], concurrency: perClerkUser },
    async ({ event, step }) => {
      return step.run("scrub-user", () => scrubClerkUser(db, event.data.clerkUserId));
    },
  );
}

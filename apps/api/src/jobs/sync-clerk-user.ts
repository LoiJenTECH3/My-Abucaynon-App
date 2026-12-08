import { roles, users, type Database } from "@abucaynon/db";
import { eq, isNull } from "drizzle-orm";

import { inngest } from "./client";
import { clerkUserCreated, clerkUserUpdated, perClerkUser } from "./events";

export type ClerkUserData = {
  clerkUserId: string;
  email: string | null;
  name: string | null;
  imageUrl: string | null;
};

/**
 * Inserts the Clerk user as an unverified Resident, or refreshes email/name/image
 * if the row already exists (the API also creates it lazily on the first call, and
 * Inngest may retry). Role and verified status are never taken from Clerk.
 * A deleted user is left alone, so a late `created`/`updated` delivery can't bring
 * scrubbed personal data back: then `userId` is null.
 */
export async function upsertClerkUser(db: Database, data: ClerkUserData): Promise<{ userId: string | null }> {
  const [resident] = await db.select({ id: roles.id }).from(roles).where(eq(roles.key, "resident"));
  if (!resident) throw new Error("Resident role missing: run `pnpm db:seed`");

  const [row] = await db
    .insert(users)
    .values({ ...data, roleId: resident.id })
    .onConflictDoUpdate({
      target: users.clerkUserId,
      set: { email: data.email, name: data.name, imageUrl: data.imageUrl },
      setWhere: isNull(users.deletedAt),
    })
    .returning({ id: users.id });
  return { userId: row?.id ?? null };
}

/** Background job: Clerk `user.created` / `user.updated` → row in Neon `users`. */
export function createSyncClerkUser(db: Database) {
  return inngest.createFunction(
    { id: "sync-clerk-user", triggers: [clerkUserCreated, clerkUserUpdated], concurrency: perClerkUser },
    async ({ event, step }) => {
      return step.run("upsert-user", () => upsertClerkUser(db, event.data));
    },
  );
}

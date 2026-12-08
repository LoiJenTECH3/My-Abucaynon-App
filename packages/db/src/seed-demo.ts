/**
 * DEMO DATA ONLY. For local and dev-branch demos; never run against production.
 *   pnpm --filter @abucaynon/db seed:demo
 *
 * - Always: sample announcements, activities and lost & found posts.
 * - With SEED_DEMO_CLERK_ID (a Clerk user who has opened the app once, so their
 *   `users` row exists): sample requests, reports, bookings and notifications for them.
 *
 * Every demo row is tagged so it can be removed with `pnpm --filter @abucaynon/db seed:demo --clear`.
 */
import { config } from "dotenv";
import { eq, inArray, like } from "drizzle-orm";

import { createDb } from "./index";
import {
  activities,
  announcements,
  bookingLines,
  bookings,
  documentRequests,
  documentTypes,
  inventoryItems,
  lostFoundItems,
  notifications,
  reportCategories,
  reports,
  users,
} from "./schema";

config({ path: new URL("../../../.env", import.meta.url).pathname, quiet: true });

/** Marker on every demo row (purpose/description/title), used by --clear. */
const DEMO = "[demo]";

const day = 24 * 60 * 60 * 1000;
const at = (daysFromNow: number, hour: number) => {
  const d = new Date(Date.now() + daysFromNow * day);
  // Hours are Asia/Manila (UTC+8, no DST).
  d.setUTCHours(hour - 8, 0, 0, 0);
  return d;
};

async function clear(db: ReturnType<typeof createDb>["db"]) {
  await db.transaction(async (tx) => {
    await tx.delete(notifications).where(eq(notifications.type, "demo"));
    await tx.delete(bookings).where(like(bookings.purpose, `${DEMO}%`));
    await tx.delete(reports).where(like(reports.description, `${DEMO}%`));
    await tx.delete(documentRequests).where(like(documentRequests.purpose, `${DEMO}%`));
    await tx.delete(lostFoundItems).where(like(lostFoundItems.description, `${DEMO}%`));
    await tx.delete(activities).where(like(activities.details, `${DEMO}%`));
    await tx.delete(announcements).where(like(announcements.body, `${DEMO}%`));
  });
}

async function main() {
  const url = process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL;
  if (!url) throw new Error("Set DATABASE_URL_UNPOOLED in the repo-root .env");
  if (process.env.NEON_BRANCH === "production" && !process.argv.includes("--force")) {
    throw new Error("Refusing to seed demo data on the Neon production branch (pass --force to override).");
  }
  const { db, pool } = createDb(url, 1);
  try {
    await clear(db);
    if (process.argv.includes("--clear")) {
      console.log("Demo data removed.");
      return;
    }

    await db.insert(announcements).values([
      {
        title: "Water interruption on Saturday",
        body: `${DEMO} Leyte Metro Water will repair the main line on Saturday from 8:00 AM to 5:00 PM. Puroks 3 to 6 will have no water. Please store water ahead of time.`,
        category: "advisory",
        urgent: true,
        publishedAt: at(-1, 9),
      },
      {
        title: "Free anti-rabies vaccination",
        body: `${DEMO} Bring your dogs and cats to the barangay hall on Friday, 8:00 AM to 12:00 NN. Free of charge.`,
        category: "health",
        pinned: true,
        publishedAt: at(-2, 10),
      },
      {
        title: "Barangay hall office hours",
        body: `${DEMO} The hall is open Monday to Friday, 8:00 AM to 12:00 NN and 1:00 PM to 5:00 PM. Bring a valid ID for verification.`,
        category: "general",
        publishedAt: at(-5, 8),
      },
      {
        title: "Typhoon preparedness reminder",
        body: `${DEMO} Prepare a go-bag with water, food, medicine, a flashlight and important documents. Listen for advisories from the barangay.`,
        category: "emergency",
        publishedAt: at(-7, 15),
      },
    ]);

    await db.insert(activities).values([
      {
        title: "Clean-up drive",
        details: `${DEMO} Join the barangay-wide clean-up. Gloves and sacks are provided.`,
        venue: "Purok 2 covered court",
        startsAt: at(3, 6),
        endsAt: at(3, 10),
      },
      {
        title: "Senior citizens' health check",
        details: `${DEMO} Free blood pressure and blood sugar check for seniors. Bring your senior citizen ID.`,
        venue: "Barangay hall",
        startsAt: at(6, 8),
        endsAt: at(6, 12),
      },
      {
        title: "Youth basketball league opening",
        details: `${DEMO} Opening ceremony and first games of the barangay youth league.`,
        venue: "Barangay basketball court",
        startsAt: at(10, 16),
        endsAt: at(10, 20),
      },
    ]);

    await db.insert(lostFoundItems).values([
      {
        type: "found",
        title: "Black umbrella",
        description: `${DEMO} Found near the barangay hall entrance.`,
        category: "personal_items",
        locationText: "Barangay hall",
        happenedOn: at(-1, 12).toISOString().slice(0, 10),
      },
      {
        type: "lost",
        title: "Brown wallet",
        description: `${DEMO} Lost around the basketball court. Contains IDs.`,
        category: "wallets_ids",
        locationText: "Basketball court",
        happenedOn: at(-3, 12).toISOString().slice(0, 10),
      },
    ]);

    const clerkId = process.env.SEED_DEMO_CLERK_ID;
    if (!clerkId) {
      console.log("Public demo content seeded. Set SEED_DEMO_CLERK_ID to add personal demo items.");
      return;
    }
    const [user] = await db.select({ id: users.id }).from(users).where(eq(users.clerkUserId, clerkId));
    if (!user) {
      console.log(`No users row for ${clerkId} yet: sign in to the app once, then run this again.`);
      return;
    }

    const types = await db.select().from(documentTypes);
    const typeId = (code: string) => types.find((t) => t.code === code)?.id ?? 0;
    const year = new Date().getFullYear();
    await db.insert(documentRequests).values([
      {
        referenceNo: `ABC-${year}-900001`,
        userId: user.id,
        documentTypeId: typeId("barangay_clearance"),
        purpose: `${DEMO} Employment`,
        status: "under_review",
        createdAt: at(-2, 10),
      },
      {
        referenceNo: `ABC-${year}-900002`,
        userId: user.id,
        documentTypeId: typeId("certificate_of_residency"),
        purpose: `${DEMO} School requirement`,
        status: "ready_for_pickup",
        createdAt: at(-4, 14),
      },
    ]);

    const [drainage] = await db
      .select({ id: reportCategories.id })
      .from(reportCategories)
      .where(eq(reportCategories.code, "drainage"));
    if (drainage) {
      await db.insert(reports).values({
        userId: user.id,
        categoryId: drainage.id,
        description: `${DEMO} Clogged canal causing flooding after rain.`,
        purokId: 3,
        status: "in_progress",
        createdAt: at(-3, 9),
      });
    }

    const [court] = await db
      .insert(bookings)
      .values({
        kind: "court",
        userId: user.id,
        purpose: `${DEMO} Family basketball game`,
        status: "approved",
        startsAt: at(5, 17),
        endsAt: at(5, 19),
      })
      .returning({ id: bookings.id });
    const [equipment] = await db
      .insert(bookings)
      .values({
        kind: "equipment",
        userId: user.id,
        purpose: `${DEMO} Birthday party`,
        status: "pending",
        startsAt: at(8, 0),
        endsAt: at(9, 0),
      })
      .returning({ id: bookings.id });
    const items = await db
      .select()
      .from(inventoryItems)
      .where(inArray(inventoryItems.code, ["chairs", "tables"]));
    if (equipment && items.length > 0) {
      await db
        .insert(bookingLines)
        .values(items.map((i) => ({ bookingId: equipment.id, itemId: i.id, qty: i.code === "chairs" ? 30 : 4 })));
    }

    await db.insert(notifications).values([
      {
        userId: user.id,
        type: "demo",
        titleKey: "notifications.types.requestReady.title",
        bodyKey: "notifications.types.requestReady.body",
        params: { ref: `ABC-${year}-900002` },
        createdAt: at(-1, 15),
      },
      {
        userId: user.id,
        type: "demo",
        entityType: "booking",
        entityId: court?.id ?? null,
        titleKey: "notifications.types.bookingApproved.title",
        bodyKey: "notifications.types.bookingApproved.body",
        params: {},
        createdAt: at(-1, 11),
      },
      {
        userId: user.id,
        type: "demo",
        titleKey: "notifications.types.reportUpdated.title",
        bodyKey: "notifications.types.reportUpdated.body",
        params: {},
        readAt: at(-2, 9),
        createdAt: at(-2, 8),
      },
    ]);
    console.log("Demo content and personal demo items seeded.");
  } finally {
    await pool.end();
  }
}

main().catch((err: unknown) => {
  console.error(err);
  process.exitCode = 1;
});

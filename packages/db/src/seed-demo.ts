/**
 * DEMO DATA ONLY. For local and dev-branch demos; never run against production.
 *   pnpm --filter @abucaynon/db seed:demo
 *
 * - Always: sample announcements and activities (with Unsplash photos when
 *   UNSPLASH_ACCESS_KEY is set), 3 lost & found posts (also with photos), a court block,
 *   5 Booked court reservations and 5 equipment rentals in December 2026, each by
 *   one of 9 sample residents (made-up names, no Clerk account, clerk id "demo_resident_*").
 * - With SEED_DEMO_CLERK_ID (a Clerk user who has opened the app once, so their
 *   `users` row exists): 3 document requests, 3 reports (each in a different
 *   status, with its status history), bookings and notifications for them.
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
  reportStatusHistory,
  reports,
  profiles,
  requestStatusHistory,
  roles,
  users,
} from "./schema";

config({ path: new URL("../../../.env", import.meta.url).pathname, quiet: true });

/** Marker on every demo row (purpose/description/title), used by --clear. */
const DEMO = "[demo]";

/** clerk_user_id prefix of the sample residents (they have no Clerk account and can't sign in). */
const DEMO_RESIDENT = "demo_resident_";

/** Made-up residents who "own" the demo bookings, so staff screens show a name. */
const SAMPLE_RESIDENTS = {
  maria: { firstName: "Maria", lastName: "Santos", sex: "female", purokId: 2, birthdate: "1978-04-12" },
  jose: { firstName: "Jose", lastName: "Reyes", sex: "male", purokId: 3, birthdate: "1985-09-03" },
  ana: { firstName: "Ana", lastName: "Cruz", sex: "female", purokId: 5, birthdate: "1992-01-25" },
  pedro: { firstName: "Pedro", lastName: "Bautista", sex: "male", purokId: 4, birthdate: "1969-11-30" },
  liza: { firstName: "Liza", lastName: "Mendoza", sex: "female", purokId: 7, birthdate: "1988-06-18" },
  ramon: { firstName: "Ramon", lastName: "Garcia", sex: "male", purokId: 1, birthdate: "1974-02-07" },
  carmela: { firstName: "Carmela", lastName: "Villanueva", sex: "female", purokId: 6, birthdate: "1956-08-21" },
  eduardo: { firstName: "Eduardo", lastName: "Ramos", sex: "male", purokId: 8, birthdate: "1990-12-02" },
  rosalinda: { firstName: "Rosalinda", lastName: "Abuyen", sex: "female", purokId: 9, birthdate: "1981-05-14" },
} as const;
type SampleResident = keyof typeof SAMPLE_RESIDENTS;

/** Creates the sample residents (verified, with a profile) and returns their user ids. */
async function sampleResidents(db: ReturnType<typeof createDb>["db"]): Promise<Record<SampleResident, string>> {
  const [resident] = await db.select({ id: roles.id }).from(roles).where(eq(roles.key, "resident"));
  if (!resident) throw new Error("resident role missing: run pnpm db:seed first");
  const ids = {} as Record<SampleResident, string>;
  let n = 0;
  for (const [key, p] of Object.entries(SAMPLE_RESIDENTS) as [SampleResident, (typeof SAMPLE_RESIDENTS)[SampleResident]][]) {
    n += 1;
    const [user] = await db
      .insert(users)
      .values({ clerkUserId: `${DEMO_RESIDENT}${key}`, roleId: resident.id, verifiedAt: new Date(), locale: "en" })
      .returning({ id: users.id });
    if (!user) throw new Error(`sample resident ${key} not created`);
    await db.insert(profiles).values({
      userId: user.id,
      firstName: p.firstName,
      lastName: p.lastName,
      birthdate: p.birthdate,
      sex: p.sex,
      civilStatus: "married",
      purokId: p.purokId,
      addressLine: `${n} Sample St.`,
      // Made-up numbers (0900 000 000x) so no real phone is ever shown in a demo.
      phone: `0900000000${n}`,
    });
    ids[key] = user.id;
  }
  return ids;
}

const day = 24 * 60 * 60 * 1000;
const at = (daysFromNow: number, hour: number) => {
  const d = new Date(Date.now() + daysFromNow * day);
  // Hours are Asia/Manila (UTC+8, no DST).
  d.setUTCHours(hour - 8, 0, 0, 0);
  return d;
};

type UnsplashResult = { urls: { raw: string }; links: { download_location: string }; user: { name: string } };

/**
 * A landscape Unsplash photo for a demo post: its hotlink URL (Unsplash forbids
 * re-hosting, so it is not uploaded to ImageKit) and the photographer credit.
 * No key or a failed call → no photo; the demo still seeds.
 */
async function unsplashPhoto(query: string): Promise<{ imagePath: string | null; credit: string }> {
  const key = process.env.UNSPLASH_ACCESS_KEY;
  if (!key) return { imagePath: null, credit: "" };
  const headers = { Authorization: `Client-ID ${key}`, "Accept-Version": "v1" };
  try {
    const params = new URLSearchParams({ query, per_page: "1", orientation: "landscape", content_filter: "high" });
    const res = await fetch(`https://api.unsplash.com/search/photos?${params}`, { headers });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const photo = ((await res.json()) as { results: UnsplashResult[] }).results[0];
    if (!photo) return { imagePath: null, credit: "" };
    // Choosing a photo counts as a download under the API guidelines.
    await fetch(photo.links.download_location, { headers });
    return { imagePath: photo.urls.raw, credit: `\n\nPhoto: ${photo.user.name} on Unsplash` };
  } catch (error) {
    console.warn(`Unsplash photo for "${query}" skipped:`, error);
    return { imagePath: null, credit: "" };
  }
}

async function clear(db: ReturnType<typeof createDb>["db"]) {
  await db.transaction(async (tx) => {
    await tx.delete(notifications).where(eq(notifications.type, "demo"));
    await tx.delete(bookings).where(like(bookings.purpose, `${DEMO}%`));
    // Profiles go with them (cascade).
    await tx.delete(users).where(like(users.clerkUserId, `${DEMO_RESIDENT}%`));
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

    const [water, vaccine, hall, typhoon, cleanup, seniors, basketball] = await Promise.all([
      unsplashPhoto("water pipe repair"),
      unsplashPhoto("dog vaccination"),
      unsplashPhoto("community hall philippines"),
      unsplashPhoto("typhoon preparedness"),
      unsplashPhoto("community clean up"),
      unsplashPhoto("blood pressure check"),
      unsplashPhoto("outdoor basketball court"),
    ]);
    const [umbrella, wallet, keys] = await Promise.all([
      unsplashPhoto("black umbrella"),
      unsplashPhoto("brown leather wallet"),
      unsplashPhoto("house keys keychain"),
    ]);

    await db.insert(announcements).values([
      {
        title: "Water interruption on Saturday",
        body: `${DEMO} Leyte Metro Water will repair the main line on Saturday from 8:00 AM to 5:00 PM. Puroks 3 to 6 will have no water. Please store water ahead of time.${water.credit}`,
        imagePath: water.imagePath,
        category: "advisory",
        urgent: true,
        publishedAt: at(-1, 9),
      },
      {
        title: "Free anti-rabies vaccination",
        body: `${DEMO} Bring your dogs and cats to the barangay hall on Friday, 8:00 AM to 12:00 NN. Free of charge.${vaccine.credit}`,
        imagePath: vaccine.imagePath,
        category: "health",
        pinned: true,
        publishedAt: at(-2, 10),
      },
      {
        title: "Barangay hall office hours",
        body: `${DEMO} The hall is open Monday to Friday, 8:00 AM to 12:00 NN and 1:00 PM to 5:00 PM. Bring a valid ID for verification.${hall.credit}`,
        imagePath: hall.imagePath,
        category: "general",
        publishedAt: at(-5, 8),
      },
      {
        title: "Typhoon preparedness reminder",
        body: `${DEMO} Prepare a go-bag with water, food, medicine, a flashlight and important documents. Listen for advisories from the barangay.${typhoon.credit}`,
        imagePath: typhoon.imagePath,
        category: "emergency",
        publishedAt: at(-7, 15),
      },
    ]);

    await db.insert(activities).values([
      {
        title: "Clean-up drive",
        details: `${DEMO} Join the barangay-wide clean-up. Gloves and sacks are provided.${cleanup.credit}`,
        imagePath: cleanup.imagePath,
        venue: "Purok 2 covered court",
        startsAt: at(3, 6),
        endsAt: at(3, 10),
      },
      {
        title: "Senior citizens' health check",
        details: `${DEMO} Free blood pressure and blood sugar check for seniors. Bring your senior citizen ID.${seniors.credit}`,
        imagePath: seniors.imagePath,
        venue: "Barangay hall",
        startsAt: at(6, 8),
        endsAt: at(6, 12),
      },
      {
        title: "Youth basketball league opening",
        details: `${DEMO} Opening ceremony and first games of the barangay youth league.${basketball.credit}`,
        imagePath: basketball.imagePath,
        venue: "Barangay basketball court",
        startsAt: at(10, 16),
        endsAt: at(10, 20),
      },
    ]);

    await db.insert(lostFoundItems).values([
      {
        type: "found",
        title: "Black umbrella",
        description: `${DEMO} Found near the barangay hall entrance.${umbrella.credit}`,
        photoPath: umbrella.imagePath,
        category: "personal_items",
        locationText: "Barangay hall",
        happenedOn: at(-1, 12).toISOString().slice(0, 10),
      },
      {
        type: "lost",
        title: "Brown wallet",
        description: `${DEMO} Lost around the basketball court. Contains IDs.${wallet.credit}`,
        photoPath: wallet.imagePath,
        category: "wallets_ids",
        locationText: "Basketball court",
        happenedOn: at(-3, 12).toISOString().slice(0, 10),
      },
      {
        type: "found",
        title: "Set of house keys",
        description: `${DEMO} Three keys on a red keychain, found beside the Purok 5 waiting shed. Claim at the hall.${keys.credit}`,
        photoPath: keys.imagePath,
        category: "keys",
        locationText: "Purok 5 waiting shed",
        happenedOn: at(-2, 12).toISOString().slice(0, 10),
      },
    ]);

    // A staff block on the court (shows as "Blocked" in every resident's day view).
    await db.insert(bookings).values({
      kind: "court",
      userId: null,
      status: "blocked",
      purpose: `${DEMO} Barangay youth league games`,
      reason: "Barangay youth league games",
      startsAt: at(5, 6),
      endsAt: at(5, 9),
    }).onConflictDoNothing();

    // 5 Booked court reservations by the sample residents in December 2026 (every
    // real resident sees them as "Booked"). Two take the whole day so
    // the calendar shows both "fully booked" and "some hours free" days. Rows that
    // would overlap a real booking are skipped (exclusion constraint).
    const residents = await sampleResidents(db);
    const decemberCourt: { date: string; from: number; to: number; purpose: string; by: SampleResident }[] = [
      { date: "2026-12-14", from: 7, to: 25, purpose: "Barangay Christmas sports fest", by: "ramon" },
      { date: "2026-12-18", from: 17, to: 21, purpose: "Purok 3 basketball league", by: "jose" },
      { date: "2026-12-20", from: 8, to: 12, purpose: "Zumba for seniors", by: "carmela" },
      { date: "2026-12-27", from: 7, to: 25, purpose: "Year-end basketball tournament finals", by: "eduardo" },
      { date: "2026-12-30", from: 13, to: 17, purpose: "Purok 7 family day", by: "liza" },
    ];
    // Hours past 23 run into the next day (25 = 1:00 AM).
    const manila = (date: string, hour: number) => new Date(Date.parse(`${date}T00:00:00+08:00`) + hour * 3_600_000);
    for (const b of decemberCourt) {
      await db
        .insert(bookings)
        .values({
          kind: "court",
          userId: residents[b.by],
          status: "approved",
          purpose: `${DEMO} ${b.purpose}`,
          startsAt: manila(b.date, b.from),
          endsAt: manila(b.date, b.to),
          paidAt: new Date(),
        })
        .onConflictDoNothing();
    }

    // Equipment rented by the sample residents in December 2026, so
    // the rental screen shows fewer left; Dec 24–25 rents every tent ("none left").
    const decemberEquipment: { from: string; to: string; purpose: string; qty: Record<string, number>; by: SampleResident }[] = [
      { from: "2026-12-13", to: "2026-12-15", purpose: "Purok 2 wake", qty: { chairs: 40, tables: 6, tents: 2 }, by: "maria" },
      { from: "2026-12-14", to: "2026-12-14", purpose: "Christmas sports fest", qty: { chairs: 25, tables: 4 }, by: "ramon" },
      { from: "2026-12-19", to: "2026-12-20", purpose: "Purok 5 wedding reception", qty: { chairs: 60, tables: 10, tents: 3 }, by: "ana" },
      { from: "2026-12-24", to: "2026-12-25", purpose: "Christmas Eve family gathering", qty: { chairs: 50, tables: 8, tents: 4 }, by: "pedro" },
      { from: "2026-12-31", to: "2026-12-31", purpose: "New Year's Eve party", qty: { chairs: 30, tables: 5, tents: 1 }, by: "rosalinda" },
    ];
    const inventory = await db.select({ id: inventoryItems.id, code: inventoryItems.code }).from(inventoryItems);
    for (const e of decemberEquipment) {
      const [rental] = await db
        .insert(bookings)
        .values({
          kind: "equipment",
          userId: residents[e.by],
          status: "approved",
          purpose: `${DEMO} ${e.purpose}`,
          startsAt: manila(e.from, 0),
          endsAt: manila(e.to, 24),
          paidAt: new Date(),
        })
        .returning({ id: bookings.id });
      if (!rental) continue;
      const lines = inventory.flatMap((i) => {
        const qty = e.qty[i.code];
        return qty ? [{ bookingId: rental.id, itemId: i.id, qty }] : [];
      });
      if (lines.length > 0) await db.insert(bookingLines).values(lines);
    }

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

    // 3 document requests, one per status a resident usually sees.
    const types = await db.select().from(documentTypes);
    const typeId = (code: string) => types.find((t) => t.code === code)?.id ?? 0;
    const year = new Date().getFullYear();
    const requestSamples = [
      {
        ref: `ABC-${year}-900001`,
        code: "barangay_clearance",
        purposeCode: "employment" as const,
        fields: { ctc_number: "CTC-2026-12345" },
        flow: ["submitted"] as const,
        createdAt: at(-1, 9),
      },
      {
        ref: `ABC-${year}-900002`,
        code: "certificate_of_residency",
        purposeCode: "school" as const,
        fields: { years_of_residency: 12 },
        flow: ["submitted", "under_review"] as const,
        createdAt: at(-2, 10),
      },
      {
        ref: `ABC-${year}-900003`,
        code: "certificate_of_indigency",
        purposeCode: "medical_assistance" as const,
        fields: { household_members: 5, income_source: "vending", monthly_income_range: "from_5000_to_9999" },
        flow: ["submitted", "under_review", "ready_for_pickup"] as const,
        createdAt: at(-4, 14),
      },
    ];
    for (const r of requestSamples) {
      const [row] = await db
        .insert(documentRequests)
        .values({
          referenceNo: r.ref,
          userId: user.id,
          documentTypeId: typeId(r.code),
          purposeCode: r.purposeCode,
          purpose: DEMO,
          fields: r.fields,
          status: r.flow[r.flow.length - 1],
          createdAt: r.createdAt,
        })
        .returning({ id: documentRequests.id });
      if (!row) continue;
      await db.insert(requestStatusHistory).values(
        r.flow.map((status, i) => ({
          requestId: row.id,
          fromStatus: i === 0 ? null : r.flow[i - 1],
          toStatus: status,
          createdAt: new Date(r.createdAt.getTime() + i * 6 * 60 * 60 * 1000),
        })),
      );
    }

    // 3 reports: Received, In Progress, Resolved.
    const categories = await db.select({ id: reportCategories.id, code: reportCategories.code }).from(reportCategories);
    const categoryId = (code: string) => categories.find((c) => c.code === code)?.id;
    const reportSamples = [
      {
        code: "street_lights",
        description: `${DEMO} The street light in front of the chapel has been off for a week. The road is very dark at night.`,
        purokId: 2,
        landmark: "In front of the chapel",
        latitude: 11.2449,
        longitude: 125.0042,
        flow: ["received"] as const,
        createdAt: at(0, 7),
      },
      {
        code: "drainage",
        description: `${DEMO} Clogged canal causing flooding after rain.`,
        purokId: 3,
        landmark: "Beside the basketball court",
        latitude: null,
        longitude: null,
        flow: ["received", "assigned", "in_progress"] as const,
        createdAt: at(-3, 9),
      },
      {
        code: "garbage",
        description: `${DEMO} Garbage was not collected for two weeks near the Purok 6 corner.`,
        purokId: 6,
        landmark: "Purok 6 corner store",
        latitude: 11.2437,
        longitude: 125.0031,
        flow: ["received", "assigned", "in_progress", "resolved"] as const,
        createdAt: at(-6, 16),
      },
    ];
    for (const r of reportSamples) {
      const id = categoryId(r.code);
      if (!id) continue;
      const [row] = await db
        .insert(reports)
        .values({
          userId: user.id,
          categoryId: id,
          description: r.description,
          purokId: r.purokId,
          landmark: r.landmark,
          latitude: r.latitude,
          longitude: r.longitude,
          status: r.flow[r.flow.length - 1],
          createdAt: r.createdAt,
        })
        .returning({ id: reports.id });
      if (!row) continue;
      await db.insert(reportStatusHistory).values(
        r.flow.map((status, i) => ({
          reportId: row.id,
          fromStatus: i === 0 ? null : r.flow[i - 1],
          toStatus: status,
          createdAt: new Date(r.createdAt.getTime() + i * 12 * 60 * 60 * 1000),
        })),
      );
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
      // Days are relative to today, so they can land on a fixed December booking: skip, like those.
      .onConflictDoNothing()
      .returning({ id: bookings.id });
    await db.insert(bookings).values({
      kind: "court",
      userId: user.id,
      purpose: `${DEMO} Purok 4 practice game`,
      status: "pending",
      startsAt: at(12, 19),
      endsAt: at(12, 21),
    }).onConflictDoNothing();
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
        params: { ref: `ABC-${year}-900003` },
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

import { randomUUID } from "node:crypto";

import { announcements, auditLogs, bookingLines, bookings, inventoryItems, profiles, roles, users } from "@abucaynon/db";
import { PRIVACY_POLICY_VERSION, courtMonthSchema, staffBorrowersPageSchema, staffCourtDaySchema, staffInventoryDaySchema } from "@abucaynon/shared";
import { and, eq, inArray } from "drizzle-orm";
import request from "supertest";
import { afterAll, describe, expect, it } from "vitest";

import { setup, testDatabaseUrl } from "./helpers";

// A far-off day, so no other test's bookings fall on it.
const DAY = "2031-03-10";
const at = (hour: number) => new Date(Date.parse(`${DAY}T00:00:00+08:00`) + hour * 3_600_000);

describe.skipIf(!testDatabaseUrl())("staff tools: announcement delete, bookings monitoring", () => {
  const { app, db, newClerkId, cleanup } = setup();
  const userIds: string[] = [];
  const blockIds: string[] = [];

  afterAll(async () => {
    if (blockIds.length) await db.delete(bookings).where(inArray(bookings.id, blockIds));
    if (userIds.length) {
      await db.delete(bookings).where(inArray(bookings.userId, userIds));
      await db.delete(announcements).where(inArray(announcements.authorId, userIds));
      await db.delete(auditLogs).where(inArray(auditLogs.actorId, userIds));
    }
    await cleanup();
  });

  async function user(role: "resident" | "staff", firstName = "Rosa") {
    const clerkId = newClerkId();
    const as = { "x-test-user": clerkId };
    await request(app).get("/v1/me").set(as).expect(200);
    await request(app).post("/v1/me/consent").set(as).send({ policyVersion: PRIVACY_POLICY_VERSION, accepted: true });
    const [r] = await db.select({ id: roles.id }).from(roles).where(eq(roles.key, role));
    const [row] = await db
      .update(users)
      .set({ roleId: r!.id, verifiedAt: new Date() })
      .where(eq(users.clerkUserId, clerkId))
      .returning({ id: users.id });
    await db.insert(profiles).values({
      userId: row!.id,
      firstName,
      lastName: "Dela Cruz",
      birthdate: "1960-01-01",
      sex: "female",
      civilStatus: "married",
      purokId: 3,
      addressLine: "5 Rizal St.",
      phone: "09171234567",
    });
    userIds.push(row!.id);
    return { as, id: row!.id };
  }

  it("staff delete an announcement: gone from the feed, audited, residents refused", async () => {
    const staff = await user("staff");
    const resident = await user("resident");
    const created = await request(app)
      .post("/v1/staff/announcements")
      .set(staff.as)
      .set("Idempotency-Key", randomUUID())
      .send({ title: "Water interruption", body: "No water on Friday.", category: "advisory" })
      .expect(201);
    const id = (created.body as { id: string }).id;

    await request(app).delete(`/v1/staff/announcements/${id}`).set(resident.as).expect(403);
    await request(app).delete(`/v1/staff/announcements/${id}`).set(staff.as).expect(204);
    await request(app).delete(`/v1/staff/announcements/${id}`).set(staff.as).expect(404);

    expect(await db.select().from(announcements).where(eq(announcements.id, id))).toHaveLength(0);
    const [entry] = await db
      .select()
      .from(auditLogs)
      .where(and(eq(auditLogs.entityId, id), eq(auditLogs.action, "announcement.delete")));
    expect(entry).toMatchObject({ actorId: staff.id, before: { title: "Water interruption" } });
  });

  it("court day: bookings and blocks in time order, closed ones left off", async () => {
    const staff = await user("staff");
    const resident = await user("resident", "Ana");
    await db.insert(bookings).values([
      { kind: "court", userId: resident.id, status: "pending", startsAt: at(19), endsAt: at(21) },
      { kind: "court", userId: resident.id, status: "cancelled", startsAt: at(8), endsAt: at(9) },
    ]);
    const [block] = await db
      .insert(bookings)
      .values({ kind: "court", status: "blocked", reason: "Barangay assembly", startsAt: at(9), endsAt: at(12) })
      .returning({ id: bookings.id });
    blockIds.push(block!.id);

    await request(app).get(`/v1/staff/bookings/court?date=${DAY}`).set(resident.as).expect(403);
    const res = await request(app).get(`/v1/staff/bookings/court?date=${DAY}`).set(staff.as).expect(200);
    const day = staffCourtDaySchema.parse(res.body);
    expect(day.bookings.map((b) => [b.status, b.residentName, b.reason])).toEqual([
      ["blocked", null, "Barangay assembly"],
      ["pending", "Ana Dela Cruz", null],
    ]);
    await request(app).get("/v1/staff/bookings/court?date=2031-02-30").set(staff.as).expect(400);

    const month = courtMonthSchema.parse(
      (await request(app).get("/v1/staff/bookings/court/month?month=2031-03").set(staff.as).expect(200)).body,
    );
    expect(month.days.find((d) => d.date === DAY)?.state).toBe("partial");
    await request(app).get("/v1/staff/bookings/court/month?month=2031-03").set(resident.as).expect(403);
  });

  it("inventory day: reserved and out per item; returned rentals listed but not counted", async () => {
    const staff = await user("staff");
    const resident = await user("resident", "Ben");
    const [chairs] = await db.select().from(inventoryItems).where(eq(inventoryItems.code, "chairs"));
    const rent = async (status: "pending" | "picked_up" | "returned" | "cancelled", qty: number) => {
      const [b] = await db
        .insert(bookings)
        .values({ kind: "equipment", userId: resident.id, status, startsAt: at(0), endsAt: at(24) })
        .returning({ id: bookings.id });
      await db.insert(bookingLines).values({ bookingId: b!.id, itemId: chairs!.id, qty });
    };
    await rent("pending", 5);
    await rent("picked_up", 3);
    await rent("returned", 10);
    await rent("cancelled", 7);

    const res = await request(app).get(`/v1/staff/bookings/inventory?date=${DAY}`).set(staff.as).expect(200);
    const day = staffInventoryDaySchema.parse(res.body);
    expect(day.items.find((i) => i.code === "chairs")).toEqual({
      code: "chairs",
      totalOwned: chairs!.totalOwned,
      reserved: 5,
      out: 3,
      available: chairs!.totalOwned - 8,
    });
    expect(day.rentals.map((r) => r.status).sort()).toEqual(["pending", "picked_up", "returned"]);

    // All active borrowers: walk every page (limit 2, to cross page edges) and keep this resident's rows.
    const mine: { status: string; purokName: string | null; userId: string | null }[] = [];
    let cursor: string | null = null;
    do {
      const qs: string = cursor ? `&cursor=${cursor}` : "";
      const page = staffBorrowersPageSchema.parse(
        (await request(app).get(`/v1/staff/bookings/borrowers?limit=2${qs}`).set(staff.as).expect(200)).body,
      );
      mine.push(...page.items.filter((b) => b.residentName === "Ben Dela Cruz"));
      cursor = page.nextCursor;
    } while (cursor);
    expect(mine.map((b) => b.status).sort()).toEqual(["pending", "picked_up"]);
    expect(mine.every((b) => b.userId === resident.id && b.purokName !== null)).toBe(true);
    await request(app).get("/v1/staff/bookings/borrowers").set(resident.as).expect(403);
  });
});

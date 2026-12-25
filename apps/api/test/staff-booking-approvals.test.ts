import { auditLogs, bookingLines, bookingStatusHistory, bookings, inventoryItems, notifications, profiles, roles, users } from "@abucaynon/db";
import { PRIVACY_POLICY_VERSION, staffInventoryDaySchema, staffPendingBookingsPageSchema } from "@abucaynon/shared";
import { and, eq, inArray } from "drizzle-orm";
import request from "supertest";
import { afterAll, describe, expect, it } from "vitest";

import { setup, testDatabaseUrl } from "./helpers";

// Far-off days, so no other test's bookings clash with these court slots.
const at = (day: string, hour: number) => new Date(Date.parse(`${day}T00:00:00+08:00`) + hour * 3_600_000);

describe.skipIf(!testDatabaseUrl())("staff booking approvals", () => {
  const { app, db, newClerkId, cleanup } = setup();
  const userIds: string[] = [];

  afterAll(async () => {
    if (userIds.length) {
      await db.delete(bookings).where(inArray(bookings.userId, userIds));
      await db.delete(notifications).where(inArray(notifications.userId, userIds));
      await db.delete(auditLogs).where(inArray(auditLogs.actorId, userIds));
    }
    await cleanup();
  });

  async function user(role: "resident" | "staff" | "super_admin") {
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
      firstName: "Lito",
      lastName: "Abad",
      birthdate: "1970-01-01",
      sex: "male",
      civilStatus: "married",
      purokId: 2,
      addressLine: "9 Real St.",
      phone: "09171234567",
    });
    userIds.push(row!.id);
    return { as, id: row!.id };
  }

  async function courtBooking(userId: string, day: string) {
    const [b] = await db
      .insert(bookings)
      .values({ kind: "court", userId, status: "pending", startsAt: at(day, 18), endsAt: at(day, 20) })
      .returning({ id: bookings.id });
    return b!.id;
  }

  const action = (id: string) => `/v1/staff/bookings/${id}/action`;
  const noticesFor = (userId: string, type: string) =>
    db.select().from(notifications).where(and(eq(notifications.userId, userId), eq(notifications.type, type)));

  it("super admin marks a reservation paid, then approves it: history, audit and notices", async () => {
    const admin = await user("super_admin");
    const resident = await user("resident");
    const id = await courtBooking(resident.id, "2031-05-12");

    // Shows in the queue (paging through: the queue is soonest first).
    const ids: string[] = [];
    let cursor: string | null = null;
    do {
      const res = await request(app)
        .get(`/v1/staff/bookings/pending?limit=50${cursor ? `&cursor=${cursor}` : ""}`)
        .set(admin.as)
        .expect(200);
      const page = staffPendingBookingsPageSchema.parse(res.body);
      ids.push(...page.items.map((b) => b.id));
      cursor = page.nextCursor;
    } while (cursor);
    expect(ids).toContain(id);

    await request(app).post(action(id)).set(admin.as).send({ action: "approve" }).expect(409);

    await request(app).post(action(id)).set(admin.as).send({ action: "mark_paid" }).expect(204);
    await request(app).post(action(id)).set(admin.as).send({ action: "mark_paid" }).expect(204); // no-op repeat
    expect(await noticesFor(resident.id, "booking_paid")).toHaveLength(1);

    await request(app).post(action(id)).set(admin.as).send({ action: "approve" }).expect(204);
    const [b] = await db.select().from(bookings).where(eq(bookings.id, id));
    expect(b).toMatchObject({ status: "approved", paidBy: admin.id });
    expect(await db.select().from(bookingStatusHistory).where(eq(bookingStatusHistory.bookingId, id))).toMatchObject([
      { fromStatus: "pending", toStatus: "approved", actorId: admin.id },
    ]);
    const audits = await db.select({ action: auditLogs.action }).from(auditLogs).where(eq(auditLogs.entityId, id));
    expect(audits.map((a) => a.action).sort()).toEqual(["booking.approved", "booking.mark_paid"]);
    expect(await noticesFor(resident.id, "booking_approved")).toHaveLength(1);

    // Already approved: a second decision is refused.
    await request(app).post(action(id)).set(admin.as).send({ action: "approve" }).expect(409);
  });

  it("staff reject with a reason the resident sees; residents can't decide", async () => {
    const staff = await user("staff");
    const resident = await user("resident");
    const id = await courtBooking(resident.id, "2031-05-13");

    await request(app).get("/v1/staff/bookings/pending").set(resident.as).expect(403);
    await request(app).post(action(id)).set(resident.as).send({ action: "mark_paid" }).expect(403);
    await request(app).post(action(id)).set(staff.as).send({ action: "reject" }).expect(400);

    await request(app).post(action(id)).set(staff.as).send({ action: "reject", reason: "Barangay event that night" }).expect(204);
    const [b] = await db.select().from(bookings).where(eq(bookings.id, id));
    expect(b).toMatchObject({ status: "rejected", reason: "Barangay event that night" });
    const [notice] = await noticesFor(resident.id, "booking_rejected");
    expect(notice?.params).toMatchObject({ reason: "Barangay event that night" });

    const mine = await request(app).get(`/v1/bookings/${id}`).set(resident.as).expect(200);
    expect(mine.body).toMatchObject({ status: "rejected", reason: "Barangay event that night" });
    await request(app).post(action(id)).set(staff.as).send({ action: "mark_paid" }).expect(409);
  });

  it("rental handover: pick up, then return; out until returned, even past its last day", async () => {
    const staff = await user("staff");
    const resident = await user("resident");
    const [chairs] = await db.select({ id: inventoryItems.id }).from(inventoryItems).where(eq(inventoryItems.code, "chairs"));
    // Two days: 2031-06-02 and 2031-06-03.
    const [rental] = await db
      .insert(bookings)
      .values({ kind: "equipment", userId: resident.id, status: "approved", paidAt: new Date(), startsAt: at("2031-06-02", 0), endsAt: at("2031-06-04", 0) })
      .returning({ id: bookings.id });
    await db.insert(bookingLines).values({ bookingId: rental!.id, itemId: chairs!.id, qty: 10 });
    const id = rental!.id;
    const out = async (day: string) => {
      const res = await request(app).get(`/v1/staff/bookings/inventory?date=${day}`).set(staff.as).expect(200);
      const inv = staffInventoryDaySchema.parse(res.body);
      return { chairs: inv.items.find((i) => i.code === "chairs")!.out, listed: inv.rentals.some((r) => r.id === id) };
    };

    // Returned before pick-up is refused.
    await request(app).post(action(id)).set(staff.as).send({ action: "return" }).expect(409);
    await request(app).post(action(id)).set(staff.as).send({ action: "pick_up" }).expect(204);
    expect(await out("2031-06-02")).toEqual({ chairs: 10, listed: true });
    // Past its last day and still not back: still out, and listed (overdue).
    expect(await out("2031-06-07")).toEqual({ chairs: 10, listed: true });

    await request(app).post(action(id)).set(staff.as).send({ action: "return" }).expect(204);
    expect(await out("2031-06-07")).toEqual({ chairs: 0, listed: false });
    expect((await out("2031-06-02")).chairs).toBe(0);

    const history = await db.select().from(bookingStatusHistory).where(eq(bookingStatusHistory.bookingId, id));
    expect(history.map((h) => [h.fromStatus, h.toStatus])).toEqual([
      ["approved", "picked_up"],
      ["picked_up", "returned"],
    ]);
    const audits = await db.select({ action: auditLogs.action }).from(auditLogs).where(eq(auditLogs.entityId, id));
    expect(audits.map((a) => a.action).sort()).toEqual(["booking.picked_up", "booking.returned"]);
    await request(app).post(action(id)).set(staff.as).send({ action: "return" }).expect(409);

    // Court bookings have no handover.
    const court = await courtBooking(resident.id, "2031-06-05");
    await db.update(bookings).set({ status: "approved", paidAt: new Date() }).where(eq(bookings.id, court));
    await request(app).post(action(court)).set(staff.as).send({ action: "pick_up" }).expect(409);
  });
});

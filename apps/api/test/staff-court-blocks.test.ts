import { auditLogs, bookings, profiles, roles, users } from "@abucaynon/db";
import { PRIVACY_POLICY_VERSION, staffCourtDaySchema } from "@abucaynon/shared";
import { and, eq, inArray } from "drizzle-orm";
import request from "supertest";
import { afterAll, describe, expect, it } from "vitest";

import { setup, testDatabaseUrl } from "./helpers";

const at = (day: string, hour: number) => new Date(Date.parse(`${day}T00:00:00+08:00`) + hour * 3_600_000);
// Far-off days, so no other test's court bookings clash.
const DAY = "2031-08-14";
const OTHER_DAY = "2031-08-15";

describe.skipIf(!testDatabaseUrl())("staff court blocks", () => {
  const { app, db, newClerkId, cleanup } = setup();
  const userIds: string[] = [];
  const blockIds: string[] = [];

  afterAll(async () => {
    if (blockIds.length) await db.delete(bookings).where(inArray(bookings.id, blockIds));
    if (userIds.length) {
      await db.delete(bookings).where(inArray(bookings.userId, userIds));
      await db.delete(auditLogs).where(inArray(auditLogs.actorId, userIds));
    }
    await cleanup();
  });

  async function user(role: "resident" | "staff") {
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
      firstName: "Nena",
      lastName: "Cruz",
      birthdate: "1975-03-01",
      sex: "female",
      civilStatus: "married",
      purokId: 3,
      addressLine: "4 Real St.",
      phone: "09171234567",
    });
    userIds.push(row!.id);
    return { as, id: row!.id };
  }

  const blocks = "/v1/staff/bookings/court/blocks";

  it("staff block hours: idempotent, shown on the day, audited, and removable", async () => {
    const staff = await user("staff");
    const body = { date: DAY, startHour: 13, hours: 3, reason: "Barangay assembly" };

    const first = await request(app).post(blocks).set(staff.as).set("Idempotency-Key", "block-key-0001").send(body).expect(201);
    const id = first.body.id as string;
    blockIds.push(id);
    // Same key again: the same block, not a second one.
    const again = await request(app).post(blocks).set(staff.as).set("Idempotency-Key", "block-key-0001").send(body).expect(200);
    expect(again.body.id).toBe(id);

    const day = staffCourtDaySchema.parse((await request(app).get(`/v1/staff/bookings/court?date=${DAY}`).set(staff.as).expect(200)).body);
    const block = day.bookings.find((b) => b.id === id);
    expect(block).toMatchObject({ status: "blocked", reason: "Barangay assembly", residentName: null });
    expect(block!.startsAt).toBe(at(DAY, 13).toISOString());
    expect(block!.endsAt).toBe(at(DAY, 16).toISOString());

    // Overlapping hours (a different key) are refused by the exclusion constraint.
    const overlap = await request(app)
      .post(blocks)
      .set(staff.as)
      .set("Idempotency-Key", "block-key-0002")
      .send({ ...body, startHour: 15, hours: 2 })
      .expect(409);
    expect(overlap.body.error).toMatchObject({ code: "BOOKING_CONFLICT", message_key: "errors.blockConflict" });

    await request(app).delete(`${blocks}/${id}`).set(staff.as).expect(204);
    expect(await db.select().from(bookings).where(eq(bookings.id, id))).toHaveLength(0);
    // Removing it again: gone.
    await request(app).delete(`${blocks}/${id}`).set(staff.as).expect(404);

    const trail = await db
      .select({ action: auditLogs.action })
      .from(auditLogs)
      .where(and(eq(auditLogs.entityId, id), eq(auditLogs.actorId, staff.id)));
    expect(trail.map((a) => a.action).sort()).toEqual(["booking.block", "booking.unblock"]);
  });

  it("refuses hours a reservation holds, past days, bad input, residents, and deleting a real booking", async () => {
    const staff = await user("staff");
    const resident = await user("resident");
    const [held] = await db
      .insert(bookings)
      .values({ kind: "court", userId: resident.id, status: "pending", startsAt: at(OTHER_DAY, 18), endsAt: at(OTHER_DAY, 20) })
      .returning({ id: bookings.id });

    const post = (key: string, body: object) => request(app).post(blocks).set(staff.as).set("Idempotency-Key", key).send(body);

    const clash = await post("block-key-0101", { date: OTHER_DAY, startHour: 19, hours: 2, reason: "Repairs" }).expect(409);
    expect(clash.body.error.message_key).toBe("errors.blockConflict");

    const past = await post("block-key-0102", { date: "2020-01-06", startHour: 8, hours: 1, reason: "Repairs" }).expect(400);
    expect(past.body.error.details.fields.date).toBe("validation.blockPast");
    await post("block-key-0103", { date: OTHER_DAY, startHour: 8, hours: 1, reason: "   " }).expect(400);
    await post("block-key-0104", { date: OTHER_DAY, startHour: 24, hours: 2, reason: "Late" }).expect(400);
    await request(app).post(blocks).set(staff.as).send({ date: OTHER_DAY, startHour: 8, hours: 1, reason: "No key" }).expect(400);

    await request(app)
      .post(blocks)
      .set(resident.as)
      .set("Idempotency-Key", "block-key-0105")
      .send({ date: OTHER_DAY, startHour: 8, hours: 1, reason: "Mine" })
      .expect(403);

    // A resident's reservation is not a block: it can't be deleted here.
    await request(app).delete(`${blocks}/${held!.id}`).set(staff.as).expect(404);
    expect(await db.select().from(bookings).where(eq(bookings.id, held!.id))).toHaveLength(1);
  });
});

import { randomUUID } from "node:crypto";

import { bookings, createDb, notifications, users } from "@abucaynon/db";
import {
  BOOKING_TERMS_VERSION,
  PRIVACY_POLICY_VERSION,
  apiErrorSchema,
  bookingDetailSchema,
  bookingsPageSchema,
  courtAvailabilitySchema,
  courtMonthSchema,
  equipmentAvailabilitySchema,
} from "@abucaynon/shared";
import { and, eq, inArray } from "drizzle-orm";
import request from "supertest";
import { afterAll, describe, expect, it } from "vitest";

import { createApp } from "../src/app";
import { expirePendingBookings } from "../src/modules/bookings/service";
import { testDatabaseUrl } from "./helpers";

const url = testDatabaseUrl();

/** Today in Manila as YYYY-MM-DD, shifted by `days`. */
function manilaDate(days = 0) {
  return new Date(Date.now() + 8 * 3600_000 + days * 86_400_000).toISOString().slice(0, 10);
}

describe.skipIf(!url)("bookings: court + equipment", () => {
  const { db, pool } = createDb(url ?? "", 12);
  const auth = {
    middleware: [],
    getClerkUserId: (req: { header(name: string): string | undefined }) => req.header("x-test-user") ?? null,
    getEmail: async () => "resident@example.test",
  };
  const app = createApp({ db, logLevel: "silent", auth });
  const created: string[] = [];

  afterAll(async () => {
    if (created.length) {
      const ids = (await db.select({ id: users.id }).from(users).where(inArray(users.clerkUserId, created))).map((u) => u.id);
      if (ids.length) {
        await db.delete(notifications).where(inArray(notifications.userId, ids));
        await db.delete(bookings).where(inArray(bookings.userId, ids));
      }
      await db.delete(users).where(inArray(users.clerkUserId, created));
    }
    await pool.end();
  });

  const as = (clerkId: string) => ({
    get: (path: string) => request(app).get(path).set("x-test-user", clerkId),
    post: (path: string, body?: object, key?: string) => {
      const r = request(app).post(path).set("x-test-user", clerkId);
      if (key) r.set("Idempotency-Key", key);
      // New reservations agree to the current terms unless a test says otherwise.
      const create = path === "/v1/bookings/court" || path === "/v1/bookings/equipment";
      return r.send(create ? { termsVersion: BOOKING_TERMS_VERSION, ...body } : body);
    },
  });

  async function resident(verified = true) {
    const clerkId = `test_${randomUUID()}`;
    created.push(clerkId);
    await as(clerkId).get("/v1/me");
    await as(clerkId).post("/v1/me/consent", { policyVersion: PRIVACY_POLICY_VERSION, accepted: true });
    if (verified) await db.update(users).set({ verifiedAt: new Date() }).where(eq(users.clerkUserId, clerkId));
    return clerkId;
  }
  async function userId(clerkId: string) {
    const [row] = await db.select({ id: users.id }).from(users).where(eq(users.clerkUserId, clerkId));
    if (!row) throw new Error("no user");
    return row.id;
  }
  const errorOf = (body: unknown) => apiErrorSchema.parse(body).error;

  describe("court", () => {
    it("unverified residents get NOT_VERIFIED", async () => {
      const res = await as(await resident(false)).get(`/v1/bookings/court/availability?date=${manilaDate(5)}`).expect(403);
      expect(errorOf(res.body).code).toBe("NOT_VERIFIED");
    });

    it("shows 18 hourly slots and marks the caller's own as 'yours', others' as 'taken'", async () => {
      const date = manilaDate(41);
      const a = await resident();
      const b = await resident();
      await as(a).post("/v1/bookings/court", { date, startHour: 7, hours: 2 }, randomUUID()).expect(201);

      const mine = courtAvailabilitySchema.parse((await as(a).get(`/v1/bookings/court/availability?date=${date}`).expect(200)).body);
      expect(mine.slots).toHaveLength(18);
      expect(mine.slots[0]?.hour).toBe(7);
      expect(mine.slots.at(-1)?.hour).toBe(24);
      // The last slot ends at 1:00 AM Manila the next day (= 17:00 UTC on `date`).
      expect(new Date(mine.slots.at(-1)?.endsAt ?? "").toISOString()).toBe(`${date}T17:00:00.000Z`);
      expect(mine.slots.slice(0, 2).map((s) => s.state)).toEqual(["yours", "yours"]);
      const theirs = courtAvailabilitySchema.parse((await as(b).get(`/v1/bookings/court/availability?date=${date}`).expect(200)).body);
      expect(theirs.slots.slice(0, 3).map((s) => s.state)).toEqual(["taken", "taken", "available"]);
    });

    it("marks calendar days as 'full' or 'partial' for the month", async () => {
      const partialDay = manilaDate(57);
      const fullDay = manilaDate(58);
      const a = await resident();
      const b = await resident();
      await as(a).post("/v1/bookings/court", { date: partialDay, startHour: 9, hours: 1 }, randomUUID()).expect(201);
      const day = courtAvailabilitySchema.parse((await as(b).get(`/v1/bookings/court/availability?date=${fullDay}`).expect(200)).body);
      const open = day.slots[0]?.hour ?? 7;
      await as(b).post("/v1/bookings/court", { date: fullDay, startHour: open, hours: day.slots.length }, randomUUID()).expect(201);

      const states = new Map<string, string>();
      for (const month of new Set([partialDay.slice(0, 7), fullDay.slice(0, 7)])) {
        const body = courtMonthSchema.parse((await as(a).get(`/v1/bookings/court/month?month=${month}`).expect(200)).body);
        for (const d of body.days) states.set(d.date, d.state);
      }
      expect(states.get(partialDay)).toBe("partial");
      expect(states.get(fullDay)).toBe("full");

      await as(a).get("/v1/bookings/court/month?month=2026-13").expect(400);
    });

    it("books consecutive hours as Pending, is idempotent, and lists it", async () => {
      const me = await resident();
      const key = randomUUID();
      const body = { date: manilaDate(42), startHour: 19, hours: 2, purpose: "Liga practice" };
      const first = bookingDetailSchema.parse((await as(me).post("/v1/bookings/court", body, key).expect(201)).body);
      expect(first.status).toBe("pending");
      expect(new Date(first.endsAt).getTime() - new Date(first.startsAt).getTime()).toBe(2 * 3600_000);
      expect(first.holdExpiresAt).not.toBeNull();
      expect(first.canCancel).toBe(true);
      const again = bookingDetailSchema.parse((await as(me).post("/v1/bookings/court", body, key).expect(200)).body);
      expect(again.id).toBe(first.id);
      const page = bookingsPageSchema.parse((await as(me).get("/v1/bookings").expect(200)).body);
      expect(page.items.map((i) => i.id)).toContain(first.id);
    });

    it("refuses a reservation without agreement to the current Booking and Rental Terms", async () => {
      const me = await resident();
      const date = manilaDate(39);
      for (const termsVersion of [undefined, "2000-01-01"]) {
        const res = await as(me)
          .post("/v1/bookings/court", { date, startHour: 7, hours: 1, termsVersion }, randomUUID())
          .expect(400);
        expect(errorOf(res.body).code).toBe("VALIDATION");
      }
      const ok = await as(me).post("/v1/bookings/court", { date, startHour: 7, hours: 1 }, randomUUID()).expect(201);
      const [row] = await db
        .select({ termsVersion: bookings.termsVersion })
        .from(bookings)
        .where(eq(bookings.id, bookingDetailSchema.parse(ok.body).id));
      expect(row?.termsVersion).toBe(BOOKING_TERMS_VERSION);
    });

    it("refuses an overlapping hour with BOOKING_CONFLICT (exclusion constraint)", async () => {
      const date = manilaDate(43);
      await as(await resident()).post("/v1/bookings/court", { date, startHour: 10, hours: 2 }, randomUUID()).expect(201);
      const res = await as(await resident())
        .post("/v1/bookings/court", { date, startHour: 11, hours: 1 }, randomUUID())
        .expect(409);
      expect(errorOf(res.body).code).toBe("BOOKING_CONFLICT");
      // Back-to-back is fine: ranges are half-open.
      await as(await resident()).post("/v1/bookings/court", { date, startHour: 12, hours: 1 }, randomUUID()).expect(201);
    });

    it("50 residents racing for one slot: exactly 1 gets it", async () => {
      const date = manilaDate(44);
      const people: string[] = [];
      for (let i = 0; i < 50; i++) people.push(await resident());
      const results = await Promise.all(
        people.map((p) => as(p).post("/v1/bookings/court", { date, startHour: 15, hours: 1 }, randomUUID())),
      );
      expect(results.filter((r) => r.status === 201)).toHaveLength(1);
      expect(results.filter((r) => r.status === 409)).toHaveLength(49);
    }, 120_000);

    it("enforces the booking window and the 2-active limit", async () => {
      const me = await resident();
      const today = await as(me).post("/v1/bookings/court", { date: manilaDate(0), startHour: 8, hours: 1 }, randomUUID());
      expect(today.status).toBe(400);
      const tooFar = await as(me).post("/v1/bookings/court", { date: manilaDate(61), startHour: 8, hours: 1 }, randomUUID());
      expect(tooFar.status).toBe(400);
      const late = await as(me).post("/v1/bookings/court", { date: manilaDate(45), startHour: 24, hours: 2 }, randomUUID());
      expect(late.status).toBe(400);

      await as(me).post("/v1/bookings/court", { date: manilaDate(45), startHour: 8, hours: 1 }, randomUUID()).expect(201);
      await as(me).post("/v1/bookings/court", { date: manilaDate(46), startHour: 8, hours: 1 }, randomUUID()).expect(201);
      const third = await as(me)
        .post("/v1/bookings/court", { date: manilaDate(47), startHour: 8, hours: 1 }, randomUUID())
        .expect(409);
      expect(errorOf(third.body).message_key).toBe("errors.bookingCourtLimit");
    });

    it("cancels ≥24h ahead (freeing the slot), refuses later, and hides others' bookings", async () => {
      const me = await resident();
      const date = manilaDate(48);
      const booking = bookingDetailSchema.parse(
        (await as(me).post("/v1/bookings/court", { date, startHour: 9, hours: 1 }, randomUUID()).expect(201)).body,
      );
      await as(await resident()).get(`/v1/bookings/${booking.id}`).expect(404);
      await as(await resident()).post(`/v1/bookings/${booking.id}/cancel`).expect(404);

      const cancelled = bookingDetailSchema.parse((await as(me).post(`/v1/bookings/${booking.id}/cancel`).expect(200)).body);
      expect(cancelled.status).toBe("cancelled");
      expect(cancelled.canCancel).toBe(false);
      await as(await resident()).post("/v1/bookings/court", { date, startHour: 9, hours: 1 }, randomUUID()).expect(201);

      const [soon] = await db
        .insert(bookings)
        .values({
          kind: "court",
          userId: await userId(me),
          startsAt: new Date(Date.now() + 10 * 3600_000),
          endsAt: new Date(Date.now() + 11 * 3600_000),
        })
        .returning({ id: bookings.id });
      const late = await as(me).post(`/v1/bookings/${soon?.id}/cancel`).expect(409);
      expect(errorOf(late.body).message_key).toBe("errors.bookingCancelTooLate");
    });

    it("splits My bookings into Reservations and Booked; paid ones are cancelled at the hall", async () => {
      const me = await resident();
      const uid = await userId(me);
      const start = new Date(Date.now() + 20 * 86_400_000);
      const at = (h: number) => new Date(start.getTime() + h * 3600_000);
      const [unpaid, paid, booked] = await db
        .insert(bookings)
        .values([
          { kind: "court", userId: uid, startsAt: at(0), endsAt: at(1) },
          { kind: "court", userId: uid, startsAt: at(2), endsAt: at(3), paidAt: new Date() },
          { kind: "court", userId: uid, startsAt: at(4), endsAt: at(5), paidAt: new Date(), status: "approved" },
        ])
        .returning({ id: bookings.id });

      const reservations = bookingsPageSchema.parse((await as(me).get("/v1/bookings?group=reservations").expect(200)).body);
      expect(reservations.items.map((i) => i.id).sort()).toEqual([unpaid?.id, paid?.id].sort());
      expect(reservations.items.find((i) => i.id === paid?.id)?.paid).toBe(true);
      const bookedPage = bookingsPageSchema.parse((await as(me).get("/v1/bookings?group=booked").expect(200)).body);
      expect(bookedPage.items.map((i) => i.id)).toEqual([booked?.id]);

      const paidDetail = bookingDetailSchema.parse((await as(me).get(`/v1/bookings/${paid?.id}`).expect(200)).body);
      expect(paidDetail.paidAt).not.toBeNull();
      expect(paidDetail.holdExpiresAt).toBeNull();
      expect(paidDetail.canCancel).toBe(false);
      for (const id of [paid?.id, booked?.id]) {
        const res = await as(me).post(`/v1/bookings/${id}/cancel`).expect(409);
        expect(errorOf(res.body).message_key).toBe("errors.bookingPaidCancelAtHall");
      }
    });

    it("expires Pending bookings after 48h and notifies the resident", async () => {
      const me = await resident();
      const uid = await userId(me);
      const start = new Date(Date.now() + 30 * 86_400_000);
      const [old] = await db
        .insert(bookings)
        .values({
          kind: "court",
          userId: uid,
          startsAt: start,
          endsAt: new Date(start.getTime() + 3600_000),
          createdAt: new Date(Date.now() - 49 * 3600_000),
        })
        .returning({ id: bookings.id });
      expect(await expirePendingBookings(db)).toBeGreaterThanOrEqual(1);
      const [row] = await db.select({ status: bookings.status }).from(bookings).where(eq(bookings.id, old?.id ?? ""));
      expect(row?.status).toBe("expired");
      const inbox = await db
        .select({ type: notifications.type })
        .from(notifications)
        .where(and(eq(notifications.userId, uid), eq(notifications.entityId, old?.id ?? "")));
      expect(inbox.map((n) => n.type)).toEqual(["booking_expired"]);
    });

    it("never expires a reservation that was paid at the hall", async () => {
      const me = await resident();
      const start = new Date(Date.now() + 31 * 86_400_000);
      const [paid] = await db
        .insert(bookings)
        .values({
          kind: "court",
          userId: await userId(me),
          startsAt: start,
          endsAt: new Date(start.getTime() + 3600_000),
          createdAt: new Date(Date.now() - 49 * 3600_000),
          paidAt: new Date(Date.now() - 30 * 3600_000),
        })
        .returning({ id: bookings.id });
      await expirePendingBookings(db);
      const [row] = await db.select({ status: bookings.status }).from(bookings).where(eq(bookings.id, paid?.id ?? ""));
      expect(row?.status).toBe("pending");
    });
  });

  describe("equipment", () => {
    it("shows what's free and refuses more than the barangay owns", async () => {
      const from = manilaDate(50);
      const to = manilaDate(51);
      const me = await resident();
      const avail = equipmentAvailabilitySchema.parse(
        (await as(me).get(`/v1/bookings/equipment/availability?from=${from}&to=${to}`).expect(200)).body,
      );
      expect(avail.items.map((i) => i.code)).toEqual(["chairs", "tables", "tents"]);
      const tents = avail.items.find((i) => i.code === "tents");
      if (!tents) throw new Error("no tents");

      const res = await as(me)
        .post(
          "/v1/bookings/equipment",
          { startDate: from, endDate: to, lines: [{ itemCode: "tents", qty: tents.available + 1 }] },
          randomUUID(),
        )
        .expect(409);
      expect(errorOf(res.body).code).toBe("BOOKING_CONFLICT");
      expect(errorOf(res.body).details).toEqual({ available: { tents: tents.available } });
    });

    it("books whole days with item lines; concurrent requests never over-allocate", async () => {
      const from = manilaDate(53);
      const to = manilaDate(54);
      const first = await resident();
      const avail = equipmentAvailabilitySchema.parse(
        (await as(first).get(`/v1/bookings/equipment/availability?from=${from}&to=${to}`).expect(200)).body,
      );
      const tables = avail.items.find((i) => i.code === "tables")?.available ?? 0;
      expect(tables).toBeGreaterThan(0);

      const people = await Promise.all(Array.from({ length: 6 }, () => resident()));
      const results = await Promise.all(
        people.map((p) =>
          as(p).post(
            "/v1/bookings/equipment",
            { startDate: from, endDate: to, lines: [{ itemCode: "tables", qty: tables }] },
            randomUUID(),
          ),
        ),
      );
      expect(results.filter((r) => r.status === 201)).toHaveLength(1);
      const winner = bookingDetailSchema.parse(results.find((r) => r.status === 201)?.body);
      expect(winner.kind).toBe("equipment");
      expect(winner.lines).toEqual([{ itemCode: "tables", qty: tables }]);
      expect(new Date(winner.endsAt).getTime() - new Date(winner.startsAt).getTime()).toBe(2 * 86_400_000);

      const after = equipmentAvailabilitySchema.parse(
        (await as(first).get(`/v1/bookings/equipment/availability?from=${from}&to=${to}`).expect(200)).body,
      );
      expect(after.items.find((i) => i.code === "tables")?.available).toBe(0);
      // A day outside the range is unaffected.
      const nextDay = equipmentAvailabilitySchema.parse(
        (await as(first).get(`/v1/bookings/equipment/availability?from=${manilaDate(55)}&to=${manilaDate(55)}`).expect(200)).body,
      );
      expect(nextDay.items.find((i) => i.code === "tables")?.available).toBe(tables);
    });

    it("limits residents to 1 active equipment booking and ranges to 7 days", async () => {
      const me = await resident();
      const long = await as(me).post(
        "/v1/bookings/equipment",
        { startDate: manilaDate(56), endDate: manilaDate(63), lines: [{ itemCode: "chairs", qty: 1 }] },
        randomUUID(),
      );
      expect(long.status).toBe(400);
      await as(me)
        .post("/v1/bookings/equipment", { startDate: manilaDate(56), endDate: manilaDate(56), lines: [{ itemCode: "chairs", qty: 1 }] }, randomUUID())
        .expect(201);
      const second = await as(me)
        .post("/v1/bookings/equipment", { startDate: manilaDate(57), endDate: manilaDate(57), lines: [{ itemCode: "chairs", qty: 1 }] }, randomUUID())
        .expect(409);
      expect(errorOf(second.body).message_key).toBe("errors.bookingEquipmentLimit");
    });
  });
});

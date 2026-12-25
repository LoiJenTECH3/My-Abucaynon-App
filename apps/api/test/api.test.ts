import {
  activities,
  announcements,
  documentRequests,
  documentTypes,
  lostFoundItems,
  notifications,
  roles,
  users,
} from "@abucaynon/db";
import { PRIVACY_POLICY_VERSION, apiErrorSchema, meSchema, staffSummarySchema } from "@abucaynon/shared";
import { eq, inArray } from "drizzle-orm";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { setup, testDatabaseUrl } from "./helpers";

const enabled = Boolean(testDatabaseUrl());

describe.skipIf(!enabled)("API against Postgres", () => {
  const ctx = enabled ? setup() : (null as unknown as ReturnType<typeof setup>);
  const tag = `[test ${Date.now()}]`;
  const announcementIds: string[] = [];
  const activityIds: string[] = [];
  const lostFoundIds: string[] = [];

  const as = (clerkId: string) => ({
    get: (url: string) => request(ctx.app).get(url).set("x-test-user", clerkId),
    post: (url: string, body?: object) => request(ctx.app).post(url).set("x-test-user", clerkId).send(body),
    put: (url: string, body?: object) => request(ctx.app).put(url).set("x-test-user", clerkId).send(body),
  });

  const validProfile = {
    firstName: "Juan",
    lastName: "Dela Cruz",
    birthdate: "1958-03-02",
    sex: "male",
    civilStatus: "married",
    purokId: 4,
    addressLine: "12 Mabini St.",
    phone: "09171234567",
  };

  beforeAll(async () => {
    const now = Date.now();
    const rows = await ctx.db
      .insert(announcements)
      .values([
        { title: `${tag} pinned`, body: "b", pinned: true, publishedAt: new Date(now + 3_000_000) },
        { title: `${tag} urgent`, body: "b", urgent: true, publishedAt: new Date(now + 2_000_000) },
        { title: `${tag} plain`, body: "b", publishedAt: new Date(now + 1_000_000) },
      ])
      .returning({ id: announcements.id });
    announcementIds.push(...rows.map((r) => r.id));
    const [act] = await ctx.db
      .insert(activities)
      .values({
        title: `${tag} activity`,
        details: "d",
        venue: "Hall",
        startsAt: new Date(now + 86_400_000),
        endsAt: new Date(now + 90_000_000),
      })
      .returning({ id: activities.id });
    if (act) activityIds.push(act.id);
    const [lf] = await ctx.db
      .insert(lostFoundItems)
      .values({
        type: "found",
        title: `${tag} zebra keychain`,
        description: "near hall",
        category: "keys",
        locationText: "Hall",
        happenedOn: "2026-12-01",
      })
      .returning({ id: lostFoundItems.id });
    if (lf) lostFoundIds.push(lf.id);
  });

  afterAll(async () => {
    if (!ctx) return;
    if (announcementIds.length) await ctx.db.delete(announcements).where(inArray(announcements.id, announcementIds));
    if (activityIds.length) await ctx.db.delete(activities).where(inArray(activities.id, activityIds));
    if (lostFoundIds.length) await ctx.db.delete(lostFoundItems).where(inArray(lostFoundItems.id, lostFoundIds));
    await ctx.db.delete(documentRequests).where(eq(documentRequests.purpose, tag));
    await ctx.cleanup();
  });

  it("GET /healthz", async () => {
    const res = await request(ctx.app).get("/healthz");
    expect(res.status).toBe(200);
  });

  it("rejects anonymous calls with the standard error shape", async () => {
    const res = await request(ctx.app).get("/v1/me");
    expect(res.status).toBe(401);
    expect(apiErrorSchema.parse(res.body).error).toEqual({
      code: "UNAUTHENTICATED",
      message_key: "errors.unauthenticated",
    });
  });

  it("onboarding: lazy user → consent gate → profile, never auto-verified", async () => {
    const me = as(ctx.newClerkId());

    const first = await me.get("/v1/me");
    expect(first.status).toBe(200);
    const body = meSchema.parse(first.body);
    expect(body).toMatchObject({ role: "resident", verified: false, consentRequired: true, profile: null });
    expect(body.permissions).toEqual(["announcements.read", "activities.read", "lostfound.read"]);

    const early = await me.put("/v1/me/profile", validProfile);
    expect(early.status).toBe(403);
    expect(early.body.error.code).toBe("CONSENT_REQUIRED");

    const stale = await me.post("/v1/me/consent", { policyVersion: "1999-01-01", accepted: true });
    expect(stale.status).toBe(400);

    const consent = await me.post("/v1/me/consent", { policyVersion: PRIVACY_POLICY_VERSION, accepted: true });
    expect(consent.status).toBe(200);
    expect(consent.body.consentRequired).toBe(false);

    const bad = await me.put("/v1/me/profile", { ...validProfile, purokId: 12, phone: "123" });
    expect(bad.status).toBe(400);
    expect(bad.body.error.details.fields).toMatchObject({ purokId: expect.any(String), phone: "validation.phone" });

    const saved = await me.put("/v1/me/profile", validProfile);
    expect(saved.status).toBe(200);
    expect(saved.body.profile).toMatchObject({ firstName: "Juan", purokName: "Purok 4" });
    expect(saved.body.verified).toBe(false);
  });

  it("GET /v1/puroks lists Purok 1–9", async () => {
    const res = await as(ctx.newClerkId()).get("/v1/puroks");
    expect(res.body.items.map((p: { name: string }) => p.name)).toEqual(
      Array.from({ length: 9 }, (_, i) => `Purok ${i + 1}`),
    );
  });

  it("unverified residents can read but get NOT_VERIFIED for Remind me", async () => {
    const clerkId = ctx.newClerkId();
    const me = as(clerkId);
    const activityId = activityIds[0];

    const list = await me.get("/v1/activities?limit=50");
    expect(list.status).toBe(200);
    expect(list.body.items.some((a: { id: string }) => a.id === activityId)).toBe(true);

    const denied = await me.put(`/v1/activities/${activityId}/reminder`, { remind: true });
    expect(denied.status).toBe(403);
    expect(denied.body.error.code).toBe("NOT_VERIFIED");

    await ctx.db.update(users).set({ verifiedAt: new Date() }).where(eq(users.clerkUserId, clerkId));
    const allowed = await me.put(`/v1/activities/${activityId}/reminder`, { remind: true });
    expect(allowed.status).toBe(200);
    expect(allowed.body.remindMe).toBe(true);
    const detail = await me.get(`/v1/activities/${activityId}`);
    expect(detail.body.remindMe).toBe(true);
  });

  it("announcements: highlighted filter and cursor pagination without duplicates", async () => {
    const me = as(ctx.newClerkId());
    const highlighted = await me.get("/v1/announcements?highlighted=true&limit=50");
    const titles = highlighted.body.items.map((a: { title: string }) => a.title);
    expect(titles).toEqual(expect.arrayContaining([`${tag} pinned`, `${tag} urgent`]));
    expect(titles).not.toContain(`${tag} plain`);

    const p1 = await me.get("/v1/announcements?limit=2");
    expect(p1.body.items).toHaveLength(2);
    expect(p1.body.nextCursor).toEqual(expect.any(String));
    const p2 = await me.get(`/v1/announcements?limit=2&cursor=${p1.body.nextCursor}`);
    const ids1 = p1.body.items.map((a: { id: string }) => a.id);
    for (const a of p2.body.items) expect(ids1).not.toContain(a.id);
  });

  it("notifications are scoped to their owner", async () => {
    const aliceId = ctx.newClerkId();
    const bobId = ctx.newClerkId();
    await as(aliceId).get("/v1/me");
    await as(bobId).get("/v1/me");
    const [alice] = await ctx.db.select().from(users).where(eq(users.clerkUserId, aliceId));
    const [note] = await ctx.db
      .insert(notifications)
      .values({ userId: alice!.id, type: "test", titleKey: "t", bodyKey: "b" })
      .returning();

    expect((await as(aliceId).get("/v1/notifications/unread-count")).body.count).toBe(1);
    expect((await as(bobId).get("/v1/notifications")).body.items).toHaveLength(0);
    expect((await as(bobId).post(`/v1/notifications/${note!.id}/read`)).status).toBe(404);

    const read = await as(aliceId).post(`/v1/notifications/${note!.id}/read`);
    expect(read.status).toBe(200);
    expect((await as(aliceId).get("/v1/notifications/unread-count")).body.count).toBe(0);
  });

  it("active items list open requests only, for the caller only", async () => {
    const clerkId = ctx.newClerkId();
    await as(clerkId).get("/v1/me");
    const [user] = await ctx.db.select().from(users).where(eq(users.clerkUserId, clerkId));
    const [clearance] = await ctx.db.select().from(documentTypes).where(eq(documentTypes.code, "barangay_clearance"));
    const [residency] = await ctx.db
      .select()
      .from(documentTypes)
      .where(eq(documentTypes.code, "certificate_of_residency"));
    const suffix = String(Date.now()).slice(-6);
    await ctx.db.insert(documentRequests).values([
      { referenceNo: `ABC-2026-T${suffix}1`, userId: user!.id, documentTypeId: clearance!.id, purpose: tag, status: "under_review" },
      { referenceNo: `ABC-2026-T${suffix}2`, userId: user!.id, documentTypeId: residency!.id, purpose: tag, status: "released" },
    ]);

    const mine = await as(clerkId).get("/v1/me/active-items");
    expect(mine.body.items).toEqual([
      expect.objectContaining({ kind: "request", subject: "barangay_clearance", status: "under_review" }),
    ]);
    const other = await as(ctx.newClerkId()).get("/v1/me/active-items");
    expect(other.body.items).toEqual([]);
  });

  it("lost & found search never returns poster identity", async () => {
    const res = await as(ctx.newClerkId()).get("/v1/lost-found?q=zebra%20keychain");
    expect(res.status).toBe(200);
    expect(res.body.items[0]).toMatchObject({ title: `${tag} zebra keychain` });
    expect(res.body.items[0]).not.toHaveProperty("userId");
  });
  it("staff summary: residents are refused, each count needs its own permission", async () => {
    const promote = async (clerkId: string, roleKey: "staff" | "tanod") => {
      await as(clerkId).get("/v1/me");
      const [role] = await ctx.db.select({ id: roles.id }).from(roles).where(eq(roles.key, roleKey));
      await ctx.db.update(users).set({ roleId: role!.id }).where(eq(users.clerkUserId, clerkId));
    };

    const resident = await as(ctx.newClerkId()).get("/v1/staff/summary");
    expect(resident.status).toBe(403);
    expect(apiErrorSchema.parse(resident.body).error.code).toBe("FORBIDDEN");

    // Tanod is a staff-type role: only its own assigned reports are counted.
    const tanodId = ctx.newClerkId();
    await promote(tanodId, "tanod");
    const tanod = await as(tanodId).get("/v1/staff/summary");
    expect(tanod.status).toBe(200);
    expect(tanod.body).toEqual({
      requestsPending: null,
      reportsUnassigned: null,
      reportsAssignedToMe: 0,
      bookingsPending: null,
      residentsToVerify: null,
    });

    const staffId = ctx.newClerkId();
    await promote(staffId, "staff");
    const staff = await as(staffId).get("/v1/staff/summary");
    expect(staff.status).toBe(200);
    const summary = staffSummarySchema.parse(staff.body);
    // Staff don't hold reports.handle_assigned: they assign reports, they aren't assigned them.
    const { reportsAssignedToMe, ...queues } = summary;
    expect(reportsAssignedToMe).toBeNull();
    for (const value of Object.values(queues)) expect(typeof value).toBe("number");

    const me = meSchema.parse((await as(staffId).get("/v1/me")).body);
    expect(me.isStaff).toBe(true);
  });
});

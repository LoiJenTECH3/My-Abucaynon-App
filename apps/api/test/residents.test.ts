import { randomUUID } from "node:crypto";

import { auditLogs, notifications, roles, users } from "@abucaynon/db";
import { PRIVACY_POLICY_VERSION, residentDetailSchema, residentsPageSchema } from "@abucaynon/shared";
import { and, eq, inArray } from "drizzle-orm";
import request from "supertest";
import { afterAll, describe, expect, it } from "vitest";

import { setup, testDatabaseUrl } from "./helpers";

const enabled = Boolean(testDatabaseUrl());

describe.skipIf(!enabled)("staff residents directory + verification", () => {
  const ctx = enabled ? setup() : (null as unknown as ReturnType<typeof setup>);
  // A unique, letters-only surname (names reject digits) so the search only finds this run's residents.
  const surname = `Zq${randomUUID().replace(/-/g, "").slice(0, 10).replace(/\d/g, (d) => "abcdefghij"[Number(d)] ?? "a")}`;
  const mine: string[] = [];

  const as = (clerkId: string) => ({
    get: (url: string) => request(ctx.app).get(url).set("x-test-user", clerkId),
    post: (url: string, body?: object) => request(ctx.app).post(url).set("x-test-user", clerkId).send(body),
    put: (url: string, body?: object) => request(ctx.app).put(url).set("x-test-user", clerkId).send(body),
  });

  afterAll(async () => {
    // Audit rows point at their actor, so they go before the users do.
    const ids = (await ctx.db.select({ id: users.id }).from(users).where(inArray(users.clerkUserId, mine))).map((u) => u.id);
    if (ids.length) await ctx.db.delete(auditLogs).where(inArray(auditLogs.actorId, ids));
    await ctx.cleanup();
  });

  async function resident(firstName: string, purokId: number) {
    const clerkId = ctx.newClerkId();
    mine.push(clerkId);
    await as(clerkId).get("/v1/me");
    await as(clerkId).post("/v1/me/consent", { policyVersion: PRIVACY_POLICY_VERSION, accepted: true });
    const saved = await as(clerkId).put("/v1/me/profile", {
      firstName,
      middleName: "Santos",
      lastName: surname,
      birthdate: "1960-05-01",
      sex: "female",
      civilStatus: "widowed",
      purokId,
      addressLine: "3 Rizal St.",
      phone: "09171234567",
    });
    expect(saved.status).toBe(200);
    const [row] = await ctx.db.select({ id: users.id }).from(users).where(eq(users.clerkUserId, clerkId));
    return { clerkId, id: row!.id };
  }

  async function staff() {
    const { clerkId, id } = await resident("Staffer", 1);
    const [role] = await ctx.db.select({ id: roles.id }).from(roles).where(eq(roles.key, "staff"));
    await ctx.db.update(users).set({ roleId: role!.id }).where(eq(users.clerkUserId, clerkId));
    return { clerkId, id };
  }

  it("residents can't open the directory", async () => {
    const { clerkId } = await resident("Nosy", 2);
    const res = await as(clerkId).get("/v1/staff/residents");
    expect(res.status).toBe(403);
  });

  it("lists, searches by name words, filters by purok and verified", async () => {
    const maria = await resident("Maria", 3);
    await resident("Rosa", 5);
    const s = await staff();

    const byName = residentsPageSchema.parse((await as(s.clerkId).get(`/v1/staff/residents?q=maria%20${surname}`)).body);
    expect(byName.items.map((r) => r.id)).toEqual([maria.id]);
    expect(byName.items[0]).toMatchObject({ name: `Maria Santos ${surname}`, purokName: "Purok 3", verified: false });
    // The directory row carries no contact details.
    expect(byName.items[0]).not.toHaveProperty("phone");

    const byPurok = residentsPageSchema.parse((await as(s.clerkId).get(`/v1/staff/residents?q=${surname}&purokId=5`)).body);
    expect(byPurok.items.map((r) => r.name)).toEqual([`Rosa Santos ${surname}`]);

    const page = residentsPageSchema.parse((await as(s.clerkId).get(`/v1/staff/residents?q=${surname}&limit=1`)).body);
    expect(page.items).toHaveLength(1);
    expect(page.nextCursor).not.toBeNull();
    const next = residentsPageSchema.parse(
      (await as(s.clerkId).get(`/v1/staff/residents?q=${surname}&limit=1&cursor=${page.nextCursor}`)).body,
    );
    expect(next.items[0]?.id).not.toBe(page.items[0]?.id);

    const bad = await as(s.clerkId).get("/v1/staff/residents?purokId=12");
    expect(bad.status).toBe(400);
  });

  it("opening a record writes a view audit entry", async () => {
    const target = await resident("Lourdes", 6);
    const s = await staff();
    const res = await as(s.clerkId).get(`/v1/staff/residents/${target.id}`);
    expect(res.status).toBe(200);
    expect(residentDetailSchema.parse(res.body)).toMatchObject({ firstName: "Lourdes", phone: "09171234567", verifiedAt: null });

    const logs = await ctx.db
      .select()
      .from(auditLogs)
      .where(and(eq(auditLogs.actorId, s.id), eq(auditLogs.entityId, target.id), eq(auditLogs.action, "view")));
    expect(logs).toHaveLength(1);

    expect((await as(s.clerkId).get(`/v1/staff/residents/${randomUUID()}`)).status).toBe(404);
    expect((await as(s.clerkId).get("/v1/staff/residents/not-a-uuid")).status).toBe(404);
  });

  it("verify: needs ID type + last 4, audits them, notifies, and can't run twice", async () => {
    const target = await resident("Corazon", 7);
    const s = await staff();
    const url = `/v1/staff/residents/${target.id}/verify`;

    const bad = await as(s.clerkId).post(url, { idType: "philsys", idLast4: "12" });
    expect(bad.status).toBe(400);
    expect(bad.body.error.details.fields).toMatchObject({ idLast4: "validation.idLast4" });

    const ok = await as(s.clerkId).post(url, { idType: "philsys", idLast4: "a9x2" });
    expect(ok.status).toBe(200);
    const detail = residentDetailSchema.parse(ok.body);
    expect(detail.verifiedAt).not.toBeNull();
    expect(detail.verifiedByName).toBe(`Staffer ${surname}`);

    const [log] = await ctx.db
      .select()
      .from(auditLogs)
      .where(and(eq(auditLogs.entityId, target.id), eq(auditLogs.action, "resident.verify")));
    expect(log).toMatchObject({ actorId: s.id, after: expect.objectContaining({ idType: "philsys", idLast4: "A9X2" }) });

    const inbox = await ctx.db.select().from(notifications).where(eq(notifications.userId, target.id));
    expect(inbox.map((n) => n.type)).toEqual(["resident_verified"]);

    const me = await as(target.clerkId).get("/v1/me");
    expect(me.body.verified).toBe(true);

    const again = await as(s.clerkId).post(url, { idType: "philsys", idLast4: "A9X2" });
    expect(again.status).toBe(409);
    expect(again.body.error.message_key).toBe("errors.alreadyVerified");
  });

  it("staff can't verify themselves", async () => {
    const s = await staff();
    const res = await as(s.clerkId).post(`/v1/staff/residents/${s.id}/verify`, { idType: "umid", idLast4: "1234" });
    expect(res.status).toBe(403);
  });
});

import { createHmac, randomBytes, randomUUID } from "node:crypto";

import { auditLogs, createDb, notifications, profiles, roles, users, type Database } from "@abucaynon/db";
import { and, eq, inArray } from "drizzle-orm";
import request from "supertest";
import { afterAll, afterEach, describe, expect, it, vi } from "vitest";

import { createApp } from "../src/app";
import { inngest } from "../src/jobs";
import { scrubClerkUser } from "../src/jobs/delete-clerk-user";
import { upsertClerkUser } from "../src/jobs/sync-clerk-user";
import { testDatabaseUrl } from "./helpers";

/** A throwaway Svix secret, in the `whsec_<base64>` form Clerk shows in the Dashboard. */
const SECRET = `whsec_${randomBytes(24).toString("base64")}`;

/** Signs a body the way Clerk (Svix / Standard Webhooks) does. */
function signedHeaders(body: string, id = `msg_${randomUUID()}`) {
  const timestamp = Math.floor(Date.now() / 1000).toString();
  const key = Buffer.from(SECRET.slice("whsec_".length), "base64");
  const signature = createHmac("sha256", key).update(`${id}.${timestamp}.${body}`).digest("base64");
  return { "svix-id": id, "svix-timestamp": timestamp, "svix-signature": `v1,${signature}`, "content-type": "application/json" };
}

function userCreatedBody(clerkUserId: string, type: "user.created" | "user.updated" = "user.created") {
  return JSON.stringify({
    type,
    object: "event",
    data: {
      id: clerkUserId,
      object: "user",
      first_name: "Juan",
      last_name: "Dela Cruz",
      image_url: "https://img.clerk.com/test.png",
      primary_email_address_id: "idn_primary",
      email_addresses: [
        { id: "idn_other", email_address: "other@example.test" },
        { id: "idn_primary", email_address: "juan@example.test" },
      ],
    },
  });
}

/** The webhook route never touches the database; it only queues an Inngest event. */
describe("POST /api/webhooks/clerk", () => {
  const app = createApp({
    // The route under test doesn't query, so a placeholder stands in for a real Database.
    db: {} as unknown as Database,
    logLevel: "silent",
    clerkWebhookSecret: SECRET,
    auth: { middleware: [], getClerkUserId: () => null, getEmail: async () => null },
  });
  const send = vi.spyOn(inngest, "send").mockResolvedValue({ ids: ["evt_test"] });
  afterEach(() => send.mockClear());

  it("rejects an unsigned delivery with the standard error shape", async () => {
    const res = await request(app)
      .post("/api/webhooks/clerk")
      .set("content-type", "application/json")
      .send(userCreatedBody("user_x"));
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("VALIDATION");
    expect(send).not.toHaveBeenCalled();
  });

  it("rejects a delivery whose body was changed after signing", async () => {
    const headers = signedHeaders(userCreatedBody("user_a"));
    const res = await request(app).post("/api/webhooks/clerk").set(headers).send(userCreatedBody("user_b"));
    expect(res.status).toBe(400);
    expect(send).not.toHaveBeenCalled();
  });

  it("queues clerk/user.created with the primary email, keyed by svix-id", async () => {
    const body = userCreatedBody("user_123");
    const headers = signedHeaders(body, "msg_fixed");
    const res = await request(app).post("/api/webhooks/clerk").set(headers).send(body);
    expect(res.status).toBe(200);
    expect(send).toHaveBeenCalledTimes(1);
    expect(send.mock.calls[0]?.[0]).toMatchObject({
      name: "clerk/user.created",
      id: "msg_fixed",
      data: {
        clerkUserId: "user_123",
        email: "juan@example.test",
        name: "Juan Dela Cruz",
        imageUrl: "https://img.clerk.com/test.png",
      },
    });
  });

  it("queues clerk/user.updated with the same fields as user.created", async () => {
    const body = userCreatedBody("user_456", "user.updated");
    const res = await request(app).post("/api/webhooks/clerk").set(signedHeaders(body, "msg_upd")).send(body);
    expect(res.status).toBe(200);
    expect(send.mock.calls[0]?.[0]).toMatchObject({
      name: "clerk/user.updated",
      id: "msg_upd",
      data: { clerkUserId: "user_456", email: "juan@example.test", name: "Juan Dela Cruz" },
    });
  });

  it("queues clerk/user.deleted with only the Clerk id", async () => {
    const body = JSON.stringify({ type: "user.deleted", object: "event", data: { id: "user_789", object: "user", deleted: true } });
    const res = await request(app).post("/api/webhooks/clerk").set(signedHeaders(body, "msg_del")).send(body);
    expect(res.status).toBe(200);
    expect(send.mock.calls[0]?.[0]).toEqual(
      expect.objectContaining({ name: "clerk/user.deleted", id: "msg_del", data: { clerkUserId: "user_789" } }),
    );
  });

  it("acknowledges other event types without queuing anything", async () => {
    const body = JSON.stringify({ type: "session.created", object: "event", data: { id: "sess_1" } });
    const res = await request(app).post("/api/webhooks/clerk").set(signedHeaders(body)).send(body);
    expect(res.status).toBe(200);
    expect(send).not.toHaveBeenCalled();
  });
});

const url = testDatabaseUrl();

/** The job's database step, against the real (non-production) Neon branch. */
describe.skipIf(!url)("sync-clerk-user job: upsertClerkUser", () => {
  const { db, pool } = createDb(url ?? "", 2);
  const created: string[] = [];
  afterAll(async () => {
    if (created.length) await db.delete(users).where(inArray(users.clerkUserId, created));
    await pool.end();
  });

  it("inserts an unverified Resident, and a retry updates instead of duplicating", async () => {
    const clerkUserId = `test_${randomUUID()}`;
    created.push(clerkUserId);
    const data = { clerkUserId, email: "juan@example.test", name: "Juan", imageUrl: null };

    const first = await upsertClerkUser(db, data);
    const again = await upsertClerkUser(db, { ...data, name: "Juan Dela Cruz" });
    expect(again.userId).toBe(first.userId);

    const rows = await db
      .select({ name: users.name, verifiedAt: users.verifiedAt, role: roles.key })
      .from(users)
      .innerJoin(roles, eq(users.roleId, roles.id))
      .where(eq(users.clerkUserId, clerkUserId));
    expect(rows).toEqual([{ name: "Juan Dela Cruz", verifiedAt: null, role: "resident" }]);
  });
});

/** The delete job's database step: PII scrubbed, records kept, safe to repeat. */
describe.skipIf(!url)("delete-clerk-user job: scrubClerkUser", () => {
  const { db, pool } = createDb(url ?? "", 2);
  const created: string[] = [];
  afterAll(async () => {
    if (created.length) {
      const ids = (await db.select({ id: users.id }).from(users).where(inArray(users.clerkUserId, created))).map((r) => r.id);
      if (ids.length) await db.delete(auditLogs).where(and(eq(auditLogs.action, "user.deleted"), inArray(auditLogs.entityId, ids)));
      await db.delete(users).where(inArray(users.clerkUserId, created));
    }
    await pool.end();
  });

  it("erases personal data, keeps the pseudonymous row, audits once, and is idempotent", async () => {
    const clerkUserId = `test_${randomUUID()}`;
    created.push(clerkUserId);
    const { userId } = await upsertClerkUser(db, { clerkUserId, email: "juan@example.test", name: "Juan", imageUrl: "https://img.clerk.com/x.png" });
    await db.insert(profiles).values({
      userId: userId!,
      firstName: "Juan",
      lastName: "Dela Cruz",
      birthdate: "1958-03-02",
      sex: "male",
      purokId: 4,
      addressLine: "12 Mabini St.",
      phone: "09171234567",
    });
    await db.insert(notifications).values({ userId: userId!, type: "test", titleKey: "t", bodyKey: "b" });

    expect(await scrubClerkUser(db, clerkUserId)).toEqual({ userId, status: "scrubbed" });
    expect(await scrubClerkUser(db, clerkUserId)).toEqual({ userId, status: "already_deleted" });

    const [row] = await db.select().from(users).where(eq(users.id, userId!));
    expect(row).toMatchObject({ email: null, name: null, imageUrl: null, locale: null });
    expect(row?.deletedAt).toBeInstanceOf(Date);
    expect(await db.select().from(profiles).where(eq(profiles.userId, userId!))).toEqual([]);
    expect(await db.select().from(notifications).where(eq(notifications.userId, userId!))).toEqual([]);
    const audits = await db.select().from(auditLogs).where(and(eq(auditLogs.action, "user.deleted"), eq(auditLogs.entityId, userId!)));
    expect(audits).toHaveLength(1);
    expect(audits[0]).toMatchObject({ actorId: null, before: null, after: null });

    // A late user.updated delivery must not bring the name or email back.
    expect(await upsertClerkUser(db, { clerkUserId, email: "back@example.test", name: "Back", imageUrl: null })).toEqual({ userId: null });
    const [after] = await db.select({ email: users.email, name: users.name }).from(users).where(eq(users.id, userId!));
    expect(after).toEqual({ email: null, name: null });
  });

  it("writes a tombstone when Clerk deletes a user we never stored, so a late user.created is ignored", async () => {
    const clerkUserId = `test_${randomUUID()}`;
    created.push(clerkUserId);
    const result = await scrubClerkUser(db, clerkUserId);
    expect(result.status).toBe("tombstone");
    expect(await upsertClerkUser(db, { clerkUserId, email: "late@example.test", name: "Late", imageUrl: null })).toEqual({ userId: null });
    const [row] = await db.select({ email: users.email, deletedAt: users.deletedAt }).from(users).where(eq(users.clerkUserId, clerkUserId));
    expect(row?.email).toBeNull();
    expect(row?.deletedAt).toBeInstanceOf(Date);
  });
});

import { randomUUID } from "node:crypto";

import { announcements, auditLogs, deviceTokens, notifications, pushTickets, roles, users } from "@abucaynon/db";
import { PRIVACY_POLICY_VERSION, announcementSchema } from "@abucaynon/shared";
import { and, eq, inArray } from "drizzle-orm";
import request from "supertest";
import { afterAll, describe, expect, it } from "vitest";

import { createApp } from "../src/app";
import {
  broadcastAnnouncement,
  checkReceipts,
  chunk,
  dispatchPending,
  notify,
  translate,
  type PushMessage,
  type PushReceipt,
  type PushSender,
  type PushTicket,
} from "../src/lib/push";
import type { PhotoStorage, StoredFile } from "../src/lib/storage";
import { setup, testDatabaseUrl } from "./helpers";

describe("push helpers (no database)", () => {
  it("chunks into groups of at most N", () => {
    expect(chunk(Array.from({ length: 250 }, (_, i) => i), 100).map((c) => c.length)).toEqual([100, 100, 50]);
    expect(chunk([], 100)).toEqual([]);
  });

  it("translates server-side, per locale, with params and fallbacks", () => {
    expect(translate("notifications.types.residentVerified.title", {}, "en")).toBe("You're verified");
    expect(translate("notifications.types.residentVerified.title", {}, "fil")).toBe("Beripikado ka na");
    expect(translate("notifications.types.requestReady.body", { ref: "ABC-2026-000001" }, null)).toContain("ABC-2026-000001");
    expect(translate("no.such.key", {}, "fil")).toBe("no.such.key");
  });
});

/** Records every message; tokens in `gone` answer DeviceNotRegistered, `failChunks` throws. */
function fakeSender(opts: { gone?: Set<string>; receipts?: Record<string, PushReceipt> } = {}) {
  const calls: PushMessage[][] = [];
  const sender: PushSender = {
    send: async (messages) => {
      calls.push(messages);
      return messages.map((m): PushTicket =>
        opts.gone?.has(m.to)
          ? { status: "error", message: "gone", details: { error: "DeviceNotRegistered" } }
          : { status: "ok", id: `ticket-${randomUUID()}` },
      );
    },
    getReceipts: async (ids) => Object.fromEntries(ids.filter((id) => opts.receipts?.[id]).map((id) => [id, opts.receipts![id]!])),
  };
  return { sender, calls, sentTo: (tokens: Set<string>) => calls.flat().filter((m) => tokens.has(m.to)) };
}

const enabled = Boolean(testDatabaseUrl());

describe.skipIf(!enabled)("push outbox, devices, announcements manager", () => {
  const ctx = enabled ? setup() : (null as unknown as ReturnType<typeof setup>);
  const mine: string[] = [];
  const tokens = new Set<string>();
  const announcementIds: string[] = [];

  const files = new Map<string, StoredFile>();
  const storage: PhotoStorage = {
    configured: true,
    uploadAuth: () => ({ uploadUrl: "https://upload.test", publicKey: "pk", token: "t", expire: 1, signature: "s" }),
    getFile: async (id) => files.get(id) ?? null,
    deleteFile: async (id) => {
      files.delete(id);
    },
    signedUrl: (path) => `https://cdn.test${path}`,
  };
  const app = createApp({
    db: ctx?.db,
    logLevel: "silent",
    storage,
    auth: { middleware: [], getClerkUserId: (req) => req.header("x-test-user") ?? null, getEmail: async () => null },
  } as Parameters<typeof createApp>[0]);

  const as = (clerkId: string) => ({
    get: (url: string) => request(app).get(url).set("x-test-user", clerkId),
    post: (url: string, body?: object, key: string = randomUUID()) =>
      request(app).post(url).set("x-test-user", clerkId).set("Idempotency-Key", key).send(body),
    patch: (url: string, body?: object) => request(app).patch(url).set("x-test-user", clerkId).send(body),
    delete: (url: string, body?: object) => request(app).delete(url).set("x-test-user", clerkId).send(body),
  });

  afterAll(async () => {
    const ids = (await ctx.db.select({ id: users.id }).from(users).where(inArray(users.clerkUserId, mine))).map((u) => u.id);
    if (announcementIds.length) await ctx.db.delete(announcements).where(inArray(announcements.id, announcementIds));
    if (ids.length) await ctx.db.delete(auditLogs).where(inArray(auditLogs.actorId, ids));
    if (tokens.size) await ctx.db.delete(pushTickets).where(inArray(pushTickets.token, [...tokens]));
    await ctx.cleanup();
  });

  async function user(role: "resident" | "staff" = "resident", locale: "en" | "fil" = "en") {
    const clerkId = ctx.newClerkId();
    mine.push(clerkId);
    await as(clerkId).get("/v1/me");
    await as(clerkId).post("/v1/me/consent", { policyVersion: PRIVACY_POLICY_VERSION, accepted: true });
    const [r] = await ctx.db.select({ id: roles.id }).from(roles).where(eq(roles.key, role));
    const [row] = await ctx.db.update(users).set({ roleId: r!.id, locale }).where(eq(users.clerkUserId, clerkId)).returning({ id: users.id });
    return { clerkId, id: row!.id };
  }

  async function device(clerkId: string) {
    const token = `ExponentPushToken[test-${randomUUID()}]`;
    tokens.add(token);
    const res = await as(clerkId).post("/v1/devices", { token, platform: "android" });
    expect(res.status).toBe(204);
    return token;
  }

  it("devices: register, move to the latest user, refuse junk, unregister", async () => {
    const a = await user();
    const b = await user();
    const token = await device(a.clerkId);
    expect((await as(a.clerkId).post("/v1/devices", { token: "not-a-token", platform: "android" })).status).toBe(400);

    // Shared phone: b signs in on the same phone and registers the same token.
    await as(b.clerkId).post("/v1/devices", { token, platform: "android" });
    const [row] = await ctx.db.select().from(deviceTokens).where(eq(deviceTokens.token, token));
    expect(row?.userId).toBe(b.id);

    // a can no longer remove it; b can.
    await as(a.clerkId).delete("/v1/devices", { token });
    expect(await ctx.db.select().from(deviceTokens).where(eq(deviceTokens.token, token))).toHaveLength(1);
    await as(b.clerkId).delete("/v1/devices", { token });
    expect(await ctx.db.select().from(deviceTokens).where(eq(deviceTokens.token, token))).toHaveLength(0);
  });

  it("dispatch: chunks of 100, translated per user, each row pushed exactly once", async () => {
    const en = await user("resident", "en");
    const fil = await user("resident", "fil");
    const nobody = await user();
    const enTokens = new Set([await device(en.clerkId), await device(en.clerkId)]);
    const filToken = await device(fil.clerkId);

    const n = {
      type: "resident_verified",
      titleKey: "notifications.types.residentVerified.title",
      bodyKey: "notifications.types.residentVerified.body",
      url: "/services",
    };
    await ctx.db.transaction(async (tx) => {
      for (let i = 0; i < 60; i++) await notify(tx, [en.id], n);
      await notify(tx, [fil.id, nobody.id], n);
    });

    const fake = fakeSender();
    // Two dispatchers at once (e.g. a nudge and the cron): rows are claimed, so no duplicates.
    await Promise.all([dispatchPending(ctx.db, fake.sender, 50), dispatchPending(ctx.db, fake.sender, 50)]);

    expect(fake.calls.every((c) => c.length <= 100)).toBe(true);
    expect(fake.sentTo(enTokens)).toHaveLength(120);
    const filMessages = fake.sentTo(new Set([filToken]));
    expect(filMessages).toHaveLength(1);
    expect(filMessages[0]).toMatchObject({ title: "Beripikado ka na", data: { url: "/services" } });

    const statuses = await ctx.db
      .select({ userId: notifications.userId, pushStatus: notifications.pushStatus })
      .from(notifications)
      .where(inArray(notifications.userId, [en.id, fil.id, nobody.id]));
    expect(statuses.filter((s) => s.userId === nobody.id).map((s) => s.pushStatus)).toEqual(["no_device"]);
    expect(statuses.filter((s) => s.userId !== nobody.id).every((s) => s.pushStatus === "sent")).toBe(true);

    // Running again sends nothing new for these rows.
    const again = fakeSender();
    await dispatchPending(ctx.db, again.sender);
    expect(again.sentTo(new Set([...enTokens, filToken]))).toHaveLength(0);
  });

  it("dead tokens are dropped: at send time and from receipts", async () => {
    const u = await user();
    const dead = await device(u.clerkId);
    const alive = await device(u.clerkId);
    await ctx.db.transaction((tx) => notify(tx, [u.id], { type: "t", titleKey: "a", bodyKey: "b" }));

    await dispatchPending(ctx.db, fakeSender({ gone: new Set([dead]) }).sender);
    const left = await ctx.db.select({ token: deviceTokens.token }).from(deviceTokens).where(eq(deviceTokens.userId, u.id));
    expect(left.map((t) => t.token)).toEqual([alive]);

    // The ok ticket for `alive` waits for its receipt; make it 20 minutes old.
    const [ticket] = await ctx.db.select().from(pushTickets).where(eq(pushTickets.token, alive));
    expect(ticket).toBeDefined();
    await ctx.db.update(pushTickets).set({ createdAt: new Date(Date.now() - 20 * 60_000) }).where(eq(pushTickets.id, ticket!.id));

    await checkReceipts(ctx.db, fakeSender({ receipts: { [ticket!.id]: { status: "error", details: { error: "DeviceNotRegistered" } } } }).sender);
    expect(await ctx.db.select().from(deviceTokens).where(eq(deviceTokens.userId, u.id))).toHaveLength(0);
    expect(await ctx.db.select().from(pushTickets).where(eq(pushTickets.id, ticket!.id))).toHaveLength(0);
  });

  it("announcements manager: staff only, audited, validated image, urgent broadcast once", async () => {
    const resident = await user();
    const staff = await user("staff");
    const phone = await device(resident.clerkId);
    const body = { title: "Water interruption", body: "No water on Friday 8AM–5PM in Purok 3.", category: "advisory", urgent: true };

    expect((await as(resident.clerkId).post("/v1/staff/announcements", body)).status).toBe(403);
    const bad = await as(staff.clerkId).post("/v1/staff/announcements", { ...body, title: "" });
    expect(bad.status).toBe(400);
    expect(bad.body.error.details.fields).toMatchObject({ title: "validation.required" });

    // A private file (or one outside /announcements) is refused and deleted.
    files.set("private1", { fileId: "private1", filePath: "/announcements/a.jpg", isPrivateFile: true, mime: "image/jpeg", size: 1000, width: 1, height: 1 });
    expect((await as(staff.clerkId).post("/v1/staff/announcements", { ...body, imageFileId: "private1" })).status).toBe(400);
    expect(files.has("private1")).toBe(false);

    files.set("img1", { fileId: "img1", filePath: "/announcements/b.jpg", isPrivateFile: false, mime: "image/jpeg", size: 1000, width: 1, height: 1 });
    const key = randomUUID();
    const created = await as(staff.clerkId).post("/v1/staff/announcements", { ...body, imageFileId: "img1" }, key);
    expect(created.status).toBe(201);
    const a = announcementSchema.parse(created.body);
    announcementIds.push(a.id);
    expect(a).toMatchObject({ title: "Water interruption", urgent: true, pinned: false });
    // A double tap (same key) returns the same post instead of a second one.
    const again = await as(staff.clerkId).post("/v1/staff/announcements", { ...body, imageFileId: "img1" }, key);
    expect(again.status).toBe(200);
    expect(again.body.id).toBe(a.id);

    const fake = fakeSender();
    expect((await broadcastAnnouncement(ctx.db, fake.sender, a.id)).sent).toBeGreaterThan(0);
    expect(fake.sentTo(new Set([phone]))[0]).toMatchObject({ title: "Water interruption", data: { url: `/announcements/${a.id}` } });
    expect((await broadcastAnnouncement(ctx.db, fake.sender, a.id)).sent).toBe(0);

    // Edit: replace the image (old file removed), pin it; audited with before/after.
    files.set("img2", { fileId: "img2", filePath: "/announcements/c.jpg", isPrivateFile: false, mime: "image/png", size: 1000, width: 1, height: 1 });
    const edited = await as(staff.clerkId).patch(`/v1/staff/announcements/${a.id}`, { ...body, pinned: true, imageFileId: "img2" });
    expect(edited.status).toBe(200);
    expect(edited.body.pinned).toBe(true);
    expect(files.has("img1")).toBe(false);

    const logs = await ctx.db
      .select({ action: auditLogs.action })
      .from(auditLogs)
      .where(and(eq(auditLogs.entityId, a.id), eq(auditLogs.actorId, staff.id)));
    expect(logs.map((l) => l.action).sort()).toEqual(["announcement.create", "announcement.update"]);

    expect((await as(staff.clerkId).patch(`/v1/staff/announcements/${randomUUID()}`, body)).status).toBe(404);
  });
});

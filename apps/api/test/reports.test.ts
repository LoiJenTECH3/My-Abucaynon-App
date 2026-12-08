import { randomUUID } from "node:crypto";

import { createDb, reports, users } from "@abucaynon/db";
import { PRIVACY_POLICY_VERSION, REPORT_RULES, apiErrorSchema, reportDetailSchema, reportsPageSchema } from "@abucaynon/shared";
import { eq, inArray } from "drizzle-orm";
import request from "supertest";
import { afterAll, describe, expect, it } from "vitest";

import { createApp } from "../src/app";
import type { PhotoStorage, StoredFile } from "../src/lib/storage";
import { testDatabaseUrl } from "./helpers";

const url = testDatabaseUrl();

/** In-memory stand-in for ImageKit: tests "upload" by putting files here. */
function fakeStorage() {
  const files = new Map<string, StoredFile>();
  const deleted: string[] = [];
  const storage: PhotoStorage = {
    configured: true,
    uploadAuth: () => ({ uploadUrl: "https://upload.test", publicKey: "pk", token: "t", expire: 1, signature: "s" }),
    getFile: async (id) => files.get(id) ?? null,
    deleteFile: async (id) => {
      deleted.push(id);
      files.delete(id);
    },
    signedUrl: (path, width) => `https://cdn.test${path}?w=${width}&signed=1`,
  };
  return { storage, files, deleted };
}

describe.skipIf(!url)("reports API (resident)", () => {
  const { db, pool } = createDb(url ?? "", 4);
  const fake = fakeStorage();
  const auth = {
    middleware: [],
    getClerkUserId: (req: { header(name: string): string | undefined }) => req.header("x-test-user") ?? null,
    getEmail: async () => "resident@example.test",
  };
  const app = createApp({ db, logLevel: "silent", auth, storage: fake.storage });
  const unconfigured = createApp({
    db,
    logLevel: "silent",
    auth,
    storage: { ...fake.storage, configured: false },
  });
  const created: string[] = [];

  afterAll(async () => {
    if (created.length) {
      const ids = (await db.select({ id: users.id }).from(users).where(inArray(users.clerkUserId, created))).map((u) => u.id);
      if (ids.length) await db.delete(reports).where(inArray(reports.userId, ids));
      await db.delete(users).where(inArray(users.clerkUserId, created));
    }
    await pool.end();
  });

  const as = (clerkId: string, target = app) => ({
    get: (path: string) => request(target).get(path).set("x-test-user", clerkId),
    post: (path: string, body?: object, key?: string) => {
      const r = request(target).post(path).set("x-test-user", clerkId);
      if (key) r.set("Idempotency-Key", key);
      return r.send(body);
    },
  });

  /** A resident with consent and, unless `verified` is false, verified at the hall. */
  async function resident(verified = true) {
    const clerkId = `test_${randomUUID()}`;
    created.push(clerkId);
    await as(clerkId).get("/v1/me");
    await as(clerkId).post("/v1/me/consent", { policyVersion: PRIVACY_POLICY_VERSION, accepted: true });
    if (verified) await db.update(users).set({ verifiedAt: new Date() }).where(eq(users.clerkUserId, clerkId));
    return clerkId;
  }

  const body = {
    categoryCode: "drainage",
    description: "Clogged canal beside the chapel floods the street.",
    purokId: 4,
    landmark: "Beside the chapel",
    hideIdentity: true,
    location: { latitude: 11.2433, longitude: 125.0047, accuracyM: 12 },
  };

  it("unverified residents get NOT_VERIFIED (the app shows Visit the hall)", async () => {
    const res = await as(await resident(false)).post("/v1/reports", body, randomUUID());
    expect(res.status).toBe(403);
    expect(apiErrorSchema.parse(res.body).error.code).toBe("NOT_VERIFIED");
  });

  it("creates a report with its map pin, Received status and first history row; retries are idempotent", async () => {
    const me = await resident();
    const key = randomUUID();
    const first = await as(me).post("/v1/reports", body, key);
    expect(first.status).toBe(201);
    const report = reportDetailSchema.parse(first.body);
    expect(report).toMatchObject({
      categoryCode: "drainage",
      status: "received",
      purokId: 4,
      hideIdentity: true,
      location: { latitude: 11.2433, longitude: 125.0047, accuracyM: 12 },
      photos: [],
      canAddPhotos: true,
    });
    expect(report.history.map((h) => h.status)).toEqual(["received"]);

    const retry = await as(me).post("/v1/reports", body, key);
    expect(retry.status).toBe(200);
    expect(retry.body.id).toBe(report.id);

    const list = reportsPageSchema.parse((await as(me).get("/v1/reports")).body);
    expect(list.items.map((r) => r.id)).toEqual([report.id]);
    expect(list.items[0]).toMatchObject({ hasLocation: true, photoCount: 0 });
  });

  it("requires an Idempotency-Key and validates the form", async () => {
    const me = await resident();
    expect((await as(me).post("/v1/reports", body)).status).toBe(400);
    const bad = await as(me).post("/v1/reports", { ...body, description: "short", location: { latitude: 200, longitude: 0 } }, randomUUID());
    expect(bad.status).toBe(400);
    expect(apiErrorSchema.parse(bad.body).error.code).toBe("VALIDATION");
  });

  it(`allows ${REPORT_RULES.dailyLimit} reports a day, then RATE_LIMITED`, async () => {
    const me = await resident();
    for (let i = 0; i < REPORT_RULES.dailyLimit; i++) {
      expect((await as(me).post("/v1/reports", { ...body, location: null }, randomUUID())).status).toBe(201);
    }
    const sixth = await as(me).post("/v1/reports", body, randomUUID());
    expect(sixth.status).toBe(429);
    expect(apiErrorSchema.parse(sixth.body).error.message_key).toBe("errors.reportDailyLimit");
  });

  it("another resident's report is not found, and flagged residents can't submit", async () => {
    const owner = await resident();
    const { id } = (await as(owner).post("/v1/reports", body, randomUUID())).body as { id: string };
    const other = await resident();
    expect((await as(other).get(`/v1/reports/${id}`)).status).toBe(404);
    expect((await as(other).post(`/v1/reports/${id}/photos/upload-auth`)).status).toBe(404);

    await db.update(users).set({ flaggedAt: new Date() }).where(eq(users.clerkUserId, other));
    const blocked = await as(other).post("/v1/reports", body, randomUUID());
    expect(blocked.status).toBe(403);
    expect(apiErrorSchema.parse(blocked.body).error.message_key).toBe("errors.reportBlocked");
  });

  it("photos: verified with storage, bad files deleted, at most 3, signed URLs only", async () => {
    const me = await resident();
    const { id } = (await as(me).post("/v1/reports", body, randomUUID())).body as { id: string };

    const auth = await as(me).post(`/v1/reports/${id}/photos/upload-auth`);
    expect(auth.status).toBe(200);
    expect(auth.body).toMatchObject({ folder: `/reports/${id}`, position: 0 });

    const put = (fileId: string, over: Partial<StoredFile> = {}) =>
      fake.files.set(fileId, {
        fileId,
        filePath: `/reports/${id}/${fileId}.jpg`,
        isPrivateFile: true,
        mime: "image/jpeg",
        size: 200_000,
        width: 1280,
        height: 960,
        ...over,
      });

    put("public_one", { isPrivateFile: false });
    const rejected = await as(me).post(`/v1/reports/${id}/photos`, { fileId: "public_one", position: 0 });
    expect(rejected.status).toBe(400);
    expect(fake.deleted).toContain("public_one");

    put("elsewhere", { filePath: "/reports/someone-else/x.jpg" });
    expect((await as(me).post(`/v1/reports/${id}/photos`, { fileId: "elsewhere", position: 0 })).status).toBe(400);

    for (const [i, f] of ["p1", "p2", "p3"].entries()) {
      put(f);
      const ok = await as(me).post(`/v1/reports/${id}/photos`, { fileId: f, position: i });
      expect(ok.status).toBe(201);
    }
    // Registering the same file again is a no-op.
    expect((await as(me).post(`/v1/reports/${id}/photos`, { fileId: "p3", position: 2 })).status).toBe(201);

    put("p4");
    const full = await as(me).post(`/v1/reports/${id}/photos`, { fileId: "p4", position: 0 });
    expect(full.status).toBe(409);
    expect((await as(me).post(`/v1/reports/${id}/photos/upload-auth`)).status).toBe(409);

    const detail = reportDetailSchema.parse((await as(me).get(`/v1/reports/${id}`)).body);
    expect(detail.photos).toHaveLength(3);
    expect(detail.canAddPhotos).toBe(false);
    expect(detail.photos[0]?.thumbUrl).toContain("signed=1");
  });

  it("without photo storage, upload-auth answers 503 SERVICE_UNAVAILABLE but reports still work", async () => {
    const me = await resident();
    const made = await as(me, unconfigured).post("/v1/reports", body, randomUUID());
    expect(made.status).toBe(201);
    const res = await as(me, unconfigured).post(`/v1/reports/${made.body.id}/photos/upload-auth`);
    expect(res.status).toBe(503);
    expect(apiErrorSchema.parse(res.body).error).toMatchObject({ code: "SERVICE_UNAVAILABLE", message_key: "errors.photosUnavailable" });
  });
});

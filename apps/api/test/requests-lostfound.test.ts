import { randomUUID } from "node:crypto";

import { auditLogs, createDb, documentRequests, lostFoundItems, profiles, users } from "@abucaynon/db";
import {
  PRIVACY_POLICY_VERSION,
  apiErrorSchema,
  documentTypesResponseSchema,
  lostFoundDetailSchema,
  lostFoundMinePageSchema,
  lostFoundPageSchema,
  requestDetailSchema,
  requestsPageSchema,
} from "@abucaynon/shared";
import { eq, inArray } from "drizzle-orm";
import request from "supertest";
import { afterAll, describe, expect, it } from "vitest";

import { createApp } from "../src/app";
import type { PhotoStorage, StoredFile } from "../src/lib/storage";
import { testDatabaseUrl } from "./helpers";

const INDIGENCY_FIELDS = {
  household_members: 4,
  income_source: "vending",
  monthly_income_range: "below_5000",
};

const url = testDatabaseUrl();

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

/** Today in Manila as YYYY-MM-DD, shifted by `days`. */
function manilaDate(days = 0) {
  return new Date(Date.now() + 8 * 3600_000 + days * 86_400_000).toISOString().slice(0, 10);
}

describe.skipIf(!url)("document requests + lost & found posting (24/7)", () => {
  const { db, pool } = createDb(url ?? "", 4);
  const fake = fakeStorage();
  const auth = {
    middleware: [],
    getClerkUserId: (req: { header(name: string): string | undefined }) => req.header("x-test-user") ?? null,
    getEmail: async () => "resident@example.test",
  };
  const app = createApp({ db, logLevel: "silent", auth, storage: fake.storage });
  const created: string[] = [];

  afterAll(async () => {
    if (created.length) {
      const ids = (await db.select({ id: users.id }).from(users).where(inArray(users.clerkUserId, created))).map((u) => u.id);
      if (ids.length) {
        // A resubmit is audited with the resident as actor.
        await db.delete(auditLogs).where(inArray(auditLogs.actorId, ids));
        await db.delete(documentRequests).where(inArray(documentRequests.userId, ids));
        await db.delete(lostFoundItems).where(inArray(lostFoundItems.userId, ids));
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
      return r.send(body);
    },
  });

  /** A consented resident; `profile` "none" skips the profile, "noCivilStatus" saves one made before civil status was asked. */
  async function resident(verified = true, profile: "full" | "noCivilStatus" | "none" = "full") {
    const clerkId = `test_${randomUUID()}`;
    created.push(clerkId);
    await as(clerkId).get("/v1/me");
    await as(clerkId).post("/v1/me/consent", { policyVersion: PRIVACY_POLICY_VERSION, accepted: true });
    if (verified) await db.update(users).set({ verifiedAt: new Date() }).where(eq(users.clerkUserId, clerkId));
    if (profile !== "none") {
      const [row] = await db.select({ id: users.id }).from(users).where(eq(users.clerkUserId, clerkId));
      await db.insert(profiles).values({
        userId: row!.id,
        firstName: "Juan",
        lastName: "Dela Cruz",
        birthdate: "1958-03-02",
        sex: "male",
        civilStatus: profile === "full" ? "married" : null,
        purokId: 4,
        addressLine: "12 Mabini St.",
        phone: "09171234567",
      });
    }
    return clerkId;
  }

  const errorOf = (body: unknown) => apiErrorSchema.parse(body).error;

  describe("requests", () => {
    it("lists the catalog with each document's extra fields", async () => {
      const res = await as(await resident(false)).get("/v1/document-types").expect(200);
      const { items } = documentTypesResponseSchema.parse(res.body);
      expect(items.map((i) => i.code)).toEqual([
        "barangay_clearance",
        "certificate_of_residency",
        "certificate_of_indigency",
      ]);
      expect(items.find((i) => i.code === "certificate_of_residency")?.fields.map((f) => f.key)).toEqual(["years_of_residency"]);
    });

    it("unverified residents get NOT_VERIFIED", async () => {
      const res = await as(await resident(false))
        .post("/v1/requests", { documentCode: "barangay_clearance", purposeCode: "employment" }, randomUUID())
        .expect(403);
      expect(errorOf(res.body).code).toBe("NOT_VERIFIED");
    });

    it("submits with a reference number, Submitted history, and is idempotent", async () => {
      const me = await resident();
      const key = randomUUID();
      const body = { documentCode: "certificate_of_residency", purposeCode: "school", fields: { years_of_residency: "12" } };
      const first = await as(me).post("/v1/requests", body, key).expect(201);
      const detail = requestDetailSchema.parse(first.body);
      expect(detail.referenceNo).toMatch(/^ABC-\d{4}-\d{6}$/);
      expect(detail.status).toBe("submitted");
      expect(detail.fields).toEqual({ years_of_residency: 12 });
      expect(detail.history.map((h) => h.status)).toEqual(["submitted"]);

      const retry = await as(me).post("/v1/requests", body, key).expect(200);
      expect(requestDetailSchema.parse(retry.body).id).toBe(detail.id);

      const list = requestsPageSchema.parse((await as(me).get("/v1/requests").expect(200)).body);
      expect(list.items.map((i) => i.id)).toEqual([detail.id]);
    });

    it("allows one open request per document type", async () => {
      const me = await resident();
      const body = { documentCode: "barangay_clearance", purposeCode: "employment" };
      await as(me).post("/v1/requests", body, randomUUID()).expect(201);
      const dup = await as(me).post("/v1/requests", body, randomUUID()).expect(409);
      expect(errorOf(dup.body).message_key).toBe("errors.requestOpenExists");
      // A different document is fine.
      await as(me)
        .post("/v1/requests", { documentCode: "certificate_of_indigency", purposeCode: "medical_assistance", fields: INDIGENCY_FIELDS }, randomUUID())
        .expect(201);
    });

    it("validates purpose, extra fields and the Idempotency-Key", async () => {
      const me = await resident();
      await as(me).post("/v1/requests", { documentCode: "barangay_clearance", purposeCode: "employment" }).expect(400);
      const other = await as(me)
        .post("/v1/requests", { documentCode: "barangay_clearance", purposeCode: "other" }, randomUUID())
        .expect(400);
      expect(errorOf(other.body).code).toBe("VALIDATION");
      const missing = await as(me)
        .post("/v1/requests", { documentCode: "certificate_of_indigency", purposeCode: "loan", fields: {} }, randomUUID())
        .expect(400);
      expect(JSON.stringify(errorOf(missing.body).details)).toContain("fields.household_members");
      const range = await as(me)
        .post("/v1/requests", { documentCode: "certificate_of_residency", purposeCode: "loan", fields: { years_of_residency: 500 } }, randomUUID())
        .expect(400);
      expect(JSON.stringify(errorOf(range.body).details)).toContain("validation.numberRange");
      const badChoice = await as(me)
        .post(
          "/v1/requests",
          { documentCode: "certificate_of_indigency", purposeCode: "loan", fields: { ...INDIGENCY_FIELDS, income_source: "lottery" } },
          randomUUID(),
        )
        .expect(400);
      expect(JSON.stringify(errorOf(badChoice.body).details)).toContain("fields.income_source");
    });

    it("needs a profile with a civil status", async () => {
      const body = { documentCode: "barangay_clearance", purposeCode: "employment" };
      const none = await as(await resident(true, "none")).post("/v1/requests", body, randomUUID()).expect(403);
      expect(errorOf(none.body).message_key).toBe("errors.profileRequired");
      const old = await as(await resident(true, "noCivilStatus")).post("/v1/requests", body, randomUUID()).expect(403);
      expect(errorOf(old.body).message_key).toBe("errors.civilStatusRequired");
    });

    it("Needs Info: only then can the owner fix the details and resubmit (→ Under Review)", async () => {
      const me = await resident();
      const body = { documentCode: "certificate_of_residency", purposeCode: "school", fields: { years_of_residency: 2 } };
      const id = requestDetailSchema.parse((await as(me).post("/v1/requests", body, randomUUID()).expect(201)).body).id;
      const fixed = { ...body, purposeCode: "other", purposeOther: "Scholarship", fields: { years_of_residency: "12" } };

      // Not in Needs Info yet.
      const early = await as(me).post(`/v1/requests/${id}/resubmit`, fixed).expect(409);
      expect(errorOf(early.body).message_key).toBe("errors.requestNotNeedsInfo");

      // Staff asked for more info (the staff queue comes in Sprint 5).
      await db.update(documentRequests).set({ status: "needs_info" }).where(eq(documentRequests.id, id));
      await as(await resident()).post(`/v1/requests/${id}/resubmit`, fixed).expect(404);
      await as(me).post(`/v1/requests/${id}/resubmit`, { ...fixed, documentCode: "barangay_clearance" }).expect(400);
      const bad = await as(me).post(`/v1/requests/${id}/resubmit`, { ...fixed, fields: { years_of_residency: 500 } }).expect(400);
      expect(JSON.stringify(errorOf(bad.body).details)).toContain("fields.years_of_residency");

      const res = requestDetailSchema.parse((await as(me).post(`/v1/requests/${id}/resubmit`, fixed).expect(200)).body);
      expect(res.status).toBe("under_review");
      expect(res.fields).toEqual({ years_of_residency: 12 });
      expect(res.purposeOther).toBe("Scholarship");
      expect(res.history.map((h) => h.status)).toEqual(["submitted", "under_review"]);

      // A second tap finds it already back in review.
      await as(me).post(`/v1/requests/${id}/resubmit`, fixed).expect(409);
    });

    it("another resident's request is not found", async () => {
      const owner = await resident();
      const res = await as(owner)
        .post("/v1/requests", { documentCode: "barangay_clearance", purposeCode: "travel" }, randomUUID())
        .expect(201);
      const id = requestDetailSchema.parse(res.body).id;
      await as(await resident()).get(`/v1/requests/${id}`).expect(404);
    });
  });

  describe("lost & found", () => {
    const post = () => ({
      type: "lost",
      title: "Blue umbrella",
      description: "Left at the waiting shed near the chapel.",
      category: "personal_items",
      locationText: "Chapel waiting shed",
      happenedOn: manilaDate(-1),
    });

    it("unverified residents can browse but not post", async () => {
      const me = await resident(false);
      lostFoundPageSchema.parse((await as(me).get("/v1/lost-found").expect(200)).body);
      const res = await as(me).post("/v1/lost-found", post(), randomUUID()).expect(403);
      expect(errorOf(res.body).code).toBe("NOT_VERIFIED");
    });

    it("posts (idempotent), shows on the board and in My posts, without poster details", async () => {
      const me = await resident();
      const key = randomUUID();
      const res = await as(me).post("/v1/lost-found", post(), key).expect(201);
      const detail = lostFoundDetailSchema.parse(res.body);
      expect(detail).toMatchObject({ status: "open", isMine: true, canAddPhoto: true, photoUrl: null });
      expect(JSON.stringify(res.body)).not.toMatch(/userId|email|phone/);
      await as(me).post("/v1/lost-found", post(), key).expect(200);

      const board = lostFoundPageSchema.parse((await as(await resident(false)).get("/v1/lost-found?limit=50").expect(200)).body);
      expect(board.items.some((i) => i.id === detail.id)).toBe(true);
      const mine = lostFoundMinePageSchema.parse((await as(me).get("/v1/lost-found/mine").expect(200)).body);
      expect(mine.items.map((i) => i.id)).toEqual([detail.id]);

      const seen = lostFoundDetailSchema.parse((await as(await resident()).get(`/v1/lost-found/${detail.id}`).expect(200)).body);
      expect(seen.isMine).toBe(false);
    });

    it("a demo post's Unsplash photo is hotlinked, not signed", async () => {
      const me = await resident();
      const { id } = lostFoundDetailSchema.parse((await as(me).post("/v1/lost-found", post(), randomUUID()).expect(201)).body);
      await db.update(lostFoundItems).set({ photoPath: "https://images.unsplash.com/photo-1?ixid=x" }).where(eq(lostFoundItems.id, id));
      const res = lostFoundDetailSchema.parse((await as(me).get(`/v1/lost-found/${id}`).expect(200)).body);
      expect(res.photoUrl).toMatch(/^https:\/\/images\.unsplash\.com\/photo-1\?ixid=x&w=\d+/);
      expect(res.thumbUrl).not.toContain("signed=1");
    });

    it("rejects future, too-old and impossible dates", async () => {
      const me = await resident();
      for (const happenedOn of [manilaDate(2), manilaDate(-400), "2026-02-30"]) {
        const res = await as(me).post("/v1/lost-found", { ...post(), happenedOn }, randomUUID()).expect(400);
        expect(JSON.stringify(errorOf(res.body).details)).toContain("happenedOn");
      }
    });

    it("one verified private photo per post; only the poster can add it", async () => {
      const me = await resident();
      const id = lostFoundDetailSchema.parse((await as(me).post("/v1/lost-found", post(), randomUUID()).expect(201)).body).id;
      await as(await resident()).post(`/v1/lost-found/${id}/photos/upload-auth`).expect(404);

      const authRes = await as(me).post(`/v1/lost-found/${id}/photos/upload-auth`).expect(200);
      expect(authRes.body.folder).toBe(`/lost-found/${id}`);

      fake.files.set("lf_public", { fileId: "lf_public", filePath: `/lost-found/${id}/a.jpg`, isPrivateFile: false, mime: "image/jpeg", size: 1000, width: 1, height: 1 });
      await as(me).post(`/v1/lost-found/${id}/photos`, { fileId: "lf_public", position: 0 }).expect(400);
      expect(fake.deleted).toContain("lf_public");

      fake.files.set("lf_ok", { fileId: "lf_ok", filePath: `/lost-found/${id}/b.jpg`, isPrivateFile: true, mime: "image/jpeg", size: 1000, width: 1, height: 1 });
      const ok = lostFoundDetailSchema.parse((await as(me).post(`/v1/lost-found/${id}/photos`, { fileId: "lf_ok", position: 0 }).expect(201)).body);
      expect(ok.photoUrl).toContain("signed=1");
      expect(ok.canAddPhoto).toBe(false);
      await as(me).post(`/v1/lost-found/${id}/photos/upload-auth`).expect(409);
    });
  });
});

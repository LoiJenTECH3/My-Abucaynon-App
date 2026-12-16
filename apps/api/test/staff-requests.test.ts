import { randomUUID } from "node:crypto";

import { auditLogs, createDb, documentRequests, notifications, profiles, roles, users } from "@abucaynon/db";
import {
  PRIVACY_POLICY_VERSION,
  REQUEST_STATUSES,
  REQUEST_TRANSITIONS,
  apiErrorSchema,
  requestDetailSchema,
  staffRequestDetailSchema,
  staffRequestsPageSchema,
  type RequestStatus,
} from "@abucaynon/shared";
import { and, desc, eq, inArray } from "drizzle-orm";
import request from "supertest";
import { afterAll, describe, expect, it } from "vitest";

import { createApp } from "../src/app";
import type { PhotoStorage, StoredFile } from "../src/lib/storage";
import { testDatabaseUrl } from "./helpers";

const url = testDatabaseUrl();

describe.skipIf(!url)("staff requests: queue, transitions, attachments", () => {
  const { db, pool } = createDb(url ?? "", 4);
  const files = new Map<string, StoredFile>();
  const storage: PhotoStorage = {
    configured: true,
    uploadAuth: () => ({ uploadUrl: "https://upload.test", publicKey: "pk", token: "t", expire: 1, signature: "s" }),
    getFile: async (id) => files.get(id) ?? null,
    deleteFile: async (id) => void files.delete(id),
    signedUrl: (path, width) => `https://cdn.test${path}?w=${width}&signed=1`,
  };
  const app = createApp({
    db,
    logLevel: "silent",
    storage,
    auth: {
      middleware: [],
      getClerkUserId: (req) => req.header("x-test-user") ?? null,
      getEmail: async () => "resident@example.test",
    },
  });
  const created: string[] = [];
  // Letters only (names reject digits), so a name search finds only this run's residents.
  const surname = `Zr${randomUUID().replace(/-/g, "").slice(0, 10).replace(/\d/g, (d) => "abcdefghij"[Number(d)] ?? "a")}`;

  const as = (clerkId: string) => ({
    get: (path: string) => request(app).get(path).set("x-test-user", clerkId),
    post: (path: string, body?: object) =>
      request(app).post(path).set("x-test-user", clerkId).set("Idempotency-Key", randomUUID()).send(body),
  });

  afterAll(async () => {
    const ids = (await db.select({ id: users.id }).from(users).where(inArray(users.clerkUserId, created))).map((u) => u.id);
    if (ids.length) {
      await db.delete(auditLogs).where(inArray(auditLogs.actorId, ids));
      await db.delete(documentRequests).where(inArray(documentRequests.userId, ids));
      await db.delete(users).where(inArray(users.id, ids));
    }
    await pool.end();
  });

  async function person(firstName: string, role?: "staff") {
    const clerkId = `test_${randomUUID()}`;
    created.push(clerkId);
    await as(clerkId).get("/v1/me");
    await as(clerkId).post("/v1/me/consent", { policyVersion: PRIVACY_POLICY_VERSION, accepted: true });
    const [row] = await db.select({ id: users.id }).from(users).where(eq(users.clerkUserId, clerkId));
    await db.insert(profiles).values({
      userId: row!.id,
      firstName,
      lastName: surname,
      birthdate: "1958-03-02",
      sex: "female",
      civilStatus: "widowed",
      purokId: 4,
      addressLine: "12 Mabini St.",
      phone: "09171234567",
    });
    const set: { verifiedAt: Date; roleId?: number } = { verifiedAt: new Date() };
    if (role) {
      const [r] = await db.select({ id: roles.id }).from(roles).where(eq(roles.key, role));
      set.roleId = r!.id;
    }
    await db.update(users).set(set).where(eq(users.id, row!.id));
    return { clerkId, id: row!.id };
  }

  async function submit(clerkId: string, documentCode = "barangay_clearance") {
    const res = await as(clerkId).post("/v1/requests", { documentCode, purposeCode: "employment" }).expect(201);
    return requestDetailSchema.parse(res.body);
  }

  const errorOf = (body: unknown) => apiErrorSchema.parse(body).error;

  it("residents can't open the queue", async () => {
    const r = await person("Nosy");
    await as(r.clerkId).get("/v1/staff/requests").expect(403);
  });

  it("every transition: allowed ones write status, history, audit and the owner's notification; the rest are refused", async () => {
    const owner = await person("Luz");
    const staff = await person("Clerk", "staff");
    const { id, referenceNo } = await submit(owner.clerkId);
    const body = (to: RequestStatus) => ({ to, reason: "Please bring your old cedula.", idChecked: true });

    for (const from of REQUEST_STATUSES) {
      for (const to of REQUEST_STATUSES) {
        await db.update(documentRequests).set({ status: from }).where(eq(documentRequests.id, id));
        const res = await as(staff.clerkId).post(`/v1/staff/requests/${id}/transition`, body(to));
        if (!REQUEST_TRANSITIONS[from].includes(to)) {
          expect(res.status, `${from} → ${to}`).toBe(409);
          expect(errorOf(res.body).message_key).toBe("errors.invalidTransition");
          continue;
        }
        expect(res.status, `${from} → ${to}`).toBe(200);
        expect(staffRequestDetailSchema.parse(res.body)).toMatchObject({ status: to, nextStatuses: REQUEST_TRANSITIONS[to] });

        const [audited] = await db
          .select()
          .from(auditLogs)
          .where(and(eq(auditLogs.entityId, id), eq(auditLogs.action, `request.${to}`)))
          .orderBy(desc(auditLogs.createdAt))
          .limit(1);
        expect(audited, `${from} → ${to}`).toMatchObject({ actorId: staff.id, before: { status: from } });

        const [notice] = await db
          .select()
          .from(notifications)
          .where(and(eq(notifications.userId, owner.id), eq(notifications.type, `request_${to}`)))
          .orderBy(desc(notifications.createdAt))
          .limit(1);
        expect(notice, `${from} → ${to}`).toMatchObject({ entityId: id, url: `/services/requests/${id}` });
        expect(notice?.params).toMatchObject({ ref: referenceNo });
      }
    }

    const mine = requestDetailSchema.parse((await as(owner.clerkId).get(`/v1/requests/${id}`)).body);
    const withReason = mine.history.find((h) => h.status === "needs_info");
    expect(withReason?.reason).toBe("Please bring your old cedula.");
  });

  it("Needs Info / Rejected need a reason; Release needs the ID check", async () => {
    const owner = await person("Nena");
    const staff = await person("Desk", "staff");
    const { id } = await submit(owner.clerkId);
    await as(staff.clerkId).post(`/v1/staff/requests/${id}/transition`, { to: "under_review" }).expect(200);

    const noReason = await as(staff.clerkId).post(`/v1/staff/requests/${id}/transition`, { to: "rejected", reason: " " });
    expect(noReason.status).toBe(400);
    expect(JSON.stringify(errorOf(noReason.body).details)).toContain("reason");

    await as(staff.clerkId).post(`/v1/staff/requests/${id}/transition`, { to: "ready_for_pickup" }).expect(200);
    const noId = await as(staff.clerkId).post(`/v1/staff/requests/${id}/transition`, { to: "released" });
    expect(noId.status).toBe(400);
    expect(JSON.stringify(errorOf(noId.body).details)).toContain("validation.idCheckRequired");
    await as(staff.clerkId).post(`/v1/staff/requests/${id}/transition`, { to: "released", idChecked: true }).expect(200);
  });

  it("a resident's resubmit goes through transition() without notifying themselves", async () => {
    const owner = await person("Tess");
    const staff = await person("Helper", "staff");
    const { id } = await submit(owner.clerkId);
    await as(staff.clerkId).post(`/v1/staff/requests/${id}/transition`, { to: "under_review" }).expect(200);
    await as(staff.clerkId).post(`/v1/staff/requests/${id}/transition`, { to: "needs_info", reason: "Purpose unclear" }).expect(200);
    await as(owner.clerkId)
      .post(`/v1/requests/${id}/resubmit`, { documentCode: "barangay_clearance", purposeCode: "school" })
      .expect(200);
    const [audited] = await db
      .select()
      .from(auditLogs)
      .where(and(eq(auditLogs.entityId, id), eq(auditLogs.actorId, owner.id)));
    expect(audited?.action).toBe("request.under_review");
    const own = await db
      .select()
      .from(notifications)
      .where(and(eq(notifications.userId, owner.id), eq(notifications.type, "request_under_review")));
    expect(own).toHaveLength(1); // only the staff move, not the resident's own resubmit
  });

  it("queue: oldest first, filters by status/type, finds by name words or a scanned reference", async () => {
    const a = await person("Ana");
    const b = await person("Bea");
    const staff = await person("Queue", "staff");
    const first = await submit(a.clerkId);
    const second = await submit(b.clerkId);
    await db.update(documentRequests).set({ status: "released" }).where(eq(documentRequests.id, second.id));

    const open = staffRequestsPageSchema.parse((await as(staff.clerkId).get(`/v1/staff/requests?q=${surname}&limit=50`)).body);
    expect(open.items.map((i) => i.id)).toContain(first.id);
    expect(open.items.map((i) => i.id)).not.toContain(second.id);
    expect(open.items.find((i) => i.id === first.id)).toMatchObject({ residentName: `Ana ${surname}`, purokName: "Purok 4" });

    const byName = staffRequestsPageSchema.parse((await as(staff.clerkId).get(`/v1/staff/requests?q=ana%20${surname}`)).body);
    expect(byName.items.map((i) => i.id)).toEqual([first.id]);

    const released = staffRequestsPageSchema.parse((await as(staff.clerkId).get(`/v1/staff/requests?status=released&q=bea%20${surname}`)).body);
    expect(released.items.map((i) => i.id)).toEqual([second.id]);

    // At the counter: a scanned reference finds the request whatever its status.
    const scanned = staffRequestsPageSchema.parse(
      (await as(staff.clerkId).get(`/v1/staff/requests?q=${second.referenceNo.toLowerCase()}`)).body,
    );
    expect(scanned.items.map((i) => i.id)).toEqual([second.id]);

    const other = staffRequestsPageSchema.parse(
      (await as(staff.clerkId).get(`/v1/staff/requests?q=${surname}&documentCode=certificate_of_indigency`)).body,
    );
    expect(other.items).toHaveLength(0);

    const all = staffRequestsPageSchema.parse((await as(staff.clerkId).get("/v1/staff/requests?limit=50")).body);
    const times = all.items.map((i) => i.createdAt);
    expect([...times].sort()).toEqual(times);
  });

  it("detail shows the resident and writes a view audit entry", async () => {
    const owner = await person("Rosa");
    const staff = await person("Viewer", "staff");
    const { id } = await submit(owner.clerkId);
    const res = staffRequestDetailSchema.parse((await as(staff.clerkId).get(`/v1/staff/requests/${id}`).expect(200)).body);
    expect(res.resident).toMatchObject({ id: owner.id, name: `Rosa ${surname}`, verified: true, addressLine: "12 Mabini St." });
    expect(res.nextStatuses).toEqual(["under_review"]);
    const views = await db
      .select()
      .from(auditLogs)
      .where(and(eq(auditLogs.entityId, id), eq(auditLogs.action, "request.view"), eq(auditLogs.actorId, staff.id)));
    expect(views).toHaveLength(1);
    await as(staff.clerkId).get(`/v1/staff/requests/${randomUUID()}`).expect(404);
  });

  it("attachments: up to 2 checked private photos, signed URLs, locked once the hall starts", async () => {
    const owner = await person("Pia");
    const staff = await person("Files", "staff");
    const { id } = await submit(owner.clerkId);
    const add = async (fileId: string, extra: Partial<StoredFile> = {}) => {
      const auth = await as(owner.clerkId).post(`/v1/requests/${id}/attachments/upload-auth`);
      if (auth.status !== 200) return auth;
      files.set(fileId, {
        fileId,
        filePath: `${auth.body.folder}/${auth.body.fileName}`,
        isPrivateFile: true,
        mime: "image/jpeg",
        size: 1000,
        width: 1,
        height: 1,
        ...extra,
      });
      return as(owner.clerkId).post(`/v1/requests/${id}/attachments`, { fileId, position: auth.body.position });
    };

    expect((await add(`${id}-public`, { isPrivateFile: false })).status).toBe(400);
    expect(files.has(`${id}-public`)).toBe(false);

    expect((await add(`${id}-a`)).status).toBe(201);
    const two = await add(`${id}-b`);
    expect(two.status).toBe(201);
    const detail = requestDetailSchema.parse(two.body);
    expect(detail.attachments.map((x) => x.position)).toEqual([0, 1]);
    expect(detail.attachments[0]?.url).toContain("signed=1");
    expect(detail.canAddAttachments).toBe(false);

    const full = await as(owner.clerkId).post(`/v1/requests/${id}/attachments/upload-auth`);
    expect(errorOf(full.body).message_key).toBe("errors.requestAttachmentsFull");

    const seen = staffRequestDetailSchema.parse((await as(staff.clerkId).get(`/v1/staff/requests/${id}`)).body);
    expect(seen.attachments).toHaveLength(2);

    await as(staff.clerkId).post(`/v1/staff/requests/${id}/transition`, { to: "under_review" }).expect(200);
    const { id: other } = await submit((await person("Lia")).clerkId);
    await as(owner.clerkId).post(`/v1/requests/${other}/attachments/upload-auth`).expect(404);
    const locked = await as(owner.clerkId).post(`/v1/requests/${id}/attachments/upload-auth`);
    expect(errorOf(locked.body).message_key).toBe("errors.requestAttachmentsLocked");
  });
});

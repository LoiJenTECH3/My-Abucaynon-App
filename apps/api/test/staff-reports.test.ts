import { randomUUID } from "node:crypto";

import {
  auditLogs,
  committeeMembers,
  committees,
  createDb,
  notifications,
  profiles,
  reportCategories,
  reports,
  roles,
  users,
} from "@abucaynon/db";
import {
  PRIVACY_POLICY_VERSION,
  apiErrorSchema,
  committeesSchema,
  reportAssignOptionsSchema,
  reportDetailSchema,
  residentDetailSchema,
  staffReportDetailSchema,
  staffReportsPageSchema,
  staffSummarySchema,
} from "@abucaynon/shared";
import { and, desc, eq, inArray } from "drizzle-orm";
import request from "supertest";
import { afterAll, describe, expect, it } from "vitest";

import { createApp } from "../src/app";
import { testDatabaseUrl } from "./helpers";

const url = testDatabaseUrl();

describe.skipIf(!url)("staff reports board: scope, hidden identity, assign → resolve → close", () => {
  const { db, pool } = createDb(url ?? "", 4);
  const app = createApp({
    db,
    logLevel: "silent",
    auth: {
      middleware: [],
      getClerkUserId: (req) => req.header("x-test-user") ?? null,
      getEmail: async () => "resident@example.test",
    },
  });
  const created: string[] = [];

  const as = (clerkId: string) => ({
    get: (path: string) => request(app).get(path).set("x-test-user", clerkId),
    post: (path: string, body?: object) =>
      request(app).post(path).set("x-test-user", clerkId).set("Idempotency-Key", randomUUID()).send(body),
  });
  const errorOf = (body: unknown) => apiErrorSchema.parse(body).error;

  /** Every board item the caller sees for `qs`, following the cursor (the dev branch has other reports). */
  async function board(clerkId: string, qs = "") {
    const items = [];
    let cursor: string | null = null;
    do {
      const res = await as(clerkId).get(`/v1/staff/reports?limit=50${qs}${cursor ? `&cursor=${cursor}` : ""}`).expect(200);
      const page = staffReportsPageSchema.parse(res.body);
      items.push(...page.items);
      cursor = page.nextCursor;
    } while (cursor);
    return items;
  }

  const testCommittee = `Test committee ${randomUUID().slice(0, 8)}`;

  // The mapping test moves stray_animals (no other test uses it); put it back before deleting test committees.
  let strayOriginal: number | null = null;

  afterAll(async () => {
    if (strayOriginal !== null) {
      await db.update(reportCategories).set({ defaultCommitteeId: strayOriginal }).where(eq(reportCategories.code, "stray_animals"));
    }
    await db.delete(committees).where(inArray(committees.name, [testCommittee, `${testCommittee} renamed`, `${testCommittee} to delete`, `${testCommittee} mapped`]));
    const ids = (await db.select({ id: users.id }).from(users).where(inArray(users.clerkUserId, created))).map((u) => u.id);
    if (ids.length) {
      await db.delete(auditLogs).where(inArray(auditLogs.actorId, ids));
      await db.delete(reports).where(inArray(reports.userId, ids));
      await db.delete(users).where(inArray(users.id, ids));
    }
    await pool.end();
  });

  async function person(firstName: string, role?: "staff" | "tanod" | "super_admin") {
    const clerkId = `test_${randomUUID()}`;
    created.push(clerkId);
    await as(clerkId).get("/v1/me");
    await as(clerkId).post("/v1/me/consent", { policyVersion: PRIVACY_POLICY_VERSION, accepted: true });
    const [row] = await db.select({ id: users.id }).from(users).where(eq(users.clerkUserId, clerkId));
    await db.insert(profiles).values({
      userId: row!.id,
      firstName,
      lastName: "Reyes",
      birthdate: "1980-05-02",
      sex: "male",
      purokId: 4,
      addressLine: "3 Rizal St.",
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

  /** Puts users on the committee that handles `categoryCode` (removed with the users in afterAll). */
  async function joinCommittee(categoryCode: "garbage" | "noise" | "drainage", ...userIds: string[]) {
    const [cat] = await db.select().from(reportCategories).where(eq(reportCategories.code, categoryCode));
    await db
      .insert(committeeMembers)
      .values(userIds.map((userId) => ({ committeeId: cat!.defaultCommitteeId!, userId })))
      .onConflictDoNothing();
    return cat!.defaultCommitteeId!;
  }

  const latestNotice = async (userId: string, type: string) =>
    (
      await db
        .select()
        .from(notifications)
        .where(and(eq(notifications.userId, userId), eq(notifications.type, type)))
        .orderBy(desc(notifications.createdAt))
        .limit(1)
    )[0];

  it("staff see all, Tanod only theirs; a hidden reporter stays hidden from the assignee", async () => {
    const owner = await person("Ana");
    const staff = await person("Clerk", "staff");
    const tanod = await person("Tonyo", "tanod");
    const otherTanod = await person("Berto", "tanod");
    const outsider = await person("Kiko", "tanod");
    await joinCommittee("garbage", tanod.id, otherTanod.id);

    const sent = await as(owner.clerkId)
      .post("/v1/reports", { categoryCode: "garbage", description: "Garbage piled up beside the chapel.", purokId: 4, hideIdentity: true })
      .expect(201);
    const id = reportDetailSchema.parse(sent.body).id;
    const path = `/v1/staff/reports/${id}`;

    // Residents can't open the board.
    await as(owner.clerkId).get("/v1/staff/reports").expect(403);

    // Staff see it in the open queue, with the reporter's name (they hold view_reporter_identity).
    const queue = await board(staff.clerkId, "&status=received&categoryCode=garbage&purokId=4");
    expect(queue.find((r) => r.id === id)).toMatchObject({ status: "received", assigneeName: null });
    const forStaff = staffReportDetailSchema.parse((await as(staff.clerkId).get(path).expect(200)).body);
    expect(forStaff.reporter).toEqual({ id: owner.id, name: "Ana Reyes" });
    expect(forStaff.actions).toEqual(["assign", "close"]);
    const [viewed] = await db
      .select()
      .from(auditLogs)
      .where(and(eq(auditLogs.entityId, id), eq(auditLogs.action, "report.view"), eq(auditLogs.actorId, staff.id)));
    expect(viewed?.after).toEqual({ hiddenIdentityShown: true });

    // A Tanod who isn't assigned can't see or touch it.
    expect((await board(tanod.clerkId)).some((r) => r.id === id)).toBe(false);
    await as(tanod.clerkId).get(path).expect(404);
    await as(tanod.clerkId).post(`${path}/action`, { action: "start" }).expect(404);

    // Assignees are the members of the category's committee; anyone else is refused.
    const options = reportAssignOptionsSchema.parse((await as(staff.clerkId).get(`${path}/assignees`).expect(200)).body);
    expect(options).toMatchObject({ committeeName: "Health and Sanitation", fallback: false });
    expect(options.assignees.some((a) => a.id === tanod.id && a.role === "tanod")).toBe(true);
    expect(options.assignees.some((a) => a.id === outsider.id)).toBe(false);
    await as(tanod.clerkId).get(`${path}/assignees`).expect(403);
    expect((await as(staff.clerkId).post(`${path}/action`, { action: "assign", assigneeId: outsider.id })).status).toBe(400);
    const bad = await as(staff.clerkId).post(`${path}/action`, { action: "assign", assigneeId: staff.id });
    expect(bad.status).toBe(400);

    // Assign (then reassign) to a Tanod: both the reporter and the assignee are told.
    await as(staff.clerkId).post(`${path}/action`, { action: "assign", assigneeId: otherTanod.id }).expect(200);
    const assigned = staffReportDetailSchema.parse(
      (await as(staff.clerkId).post(`${path}/action`, { action: "assign", assigneeId: tanod.id }).expect(200)).body,
    );
    expect(assigned).toMatchObject({ status: "assigned", assignee: { id: tanod.id, name: "Tonyo Reyes" } });
    expect(await latestNotice(owner.id, "report_assigned")).toMatchObject({ entityId: id, url: `/services/reports/${id}` });
    expect(await latestNotice(tanod.id, "report_assigned_to_you")).toMatchObject({ url: `/requests/report/${id}` });
    await as(otherTanod.clerkId).get(path).expect(404);

    // The Tanod now sees it, without the hidden name, and may only work it.
    expect((await board(tanod.clerkId)).map((r) => r.id)).toContain(id);
    const forTanod = staffReportDetailSchema.parse((await as(tanod.clerkId).get(path).expect(200)).body);
    expect(forTanod.reporter).toBeNull();
    expect(forTanod.actions).toEqual(["start"]);
    expect(errorOf((await as(tanod.clerkId).post(`${path}/action`, { action: "close", remark: "x" })).body).code).toBe("FORBIDDEN");
    const summary = staffSummarySchema.parse((await as(tanod.clerkId).get("/v1/staff/summary")).body);
    expect(summary.reportsAssignedToMe).toBeGreaterThanOrEqual(1);

    await as(tanod.clerkId).post(`${path}/action`, { action: "start" }).expect(200);
    await as(tanod.clerkId).post(`${path}/action`, { action: "resolve", remark: "Collected by the garbage truck." }).expect(200);

    // The reporter sees the public remark on their timeline.
    const own = reportDetailSchema.parse((await as(owner.clerkId).get(`/v1/reports/${id}`)).body);
    expect(own.status).toBe("resolved");
    expect(own.history.map((h) => [h.status, h.remark])).toEqual([
      ["received", null],
      ["assigned", null],
      ["assigned", null],
      ["in_progress", null],
      ["resolved", "Collected by the garbage truck."],
    ]);

    // Closing needs a reason; the reporter is told why. A closed report can't move again.
    expect((await as(staff.clerkId).post(`${path}/action`, { action: "close" })).status).toBe(400);
    await as(staff.clerkId).post(`${path}/action`, { action: "close", remark: "Duplicate of an earlier report." }).expect(200);
    expect(await latestNotice(owner.id, "report_closed")).toMatchObject({ params: { reason: "Duplicate of an earlier report." } });
    expect((await as(staff.clerkId).post(`${path}/action`, { action: "close", remark: "again" })).status).toBe(409);

    const trail = await db
      .select({ action: auditLogs.action })
      .from(auditLogs)
      .where(and(eq(auditLogs.entityId, id), inArray(auditLogs.action, ["report.assigned", "report.in_progress", "report.resolved", "report.closed"])));
    expect(trail.map((a) => a.action).sort()).toEqual(
      ["report.assigned", "report.assigned", "report.closed", "report.in_progress", "report.resolved"].sort(),
    );
  });

  it("internal notes stay internal; flagging a reporter blocks new reports until unflagged", async () => {
    const owner = await person("Rosa");
    const staff = await person("Desk", "staff");
    const tanod = await person("Lito", "tanod");
    const stranger = await person("Dodong", "tanod");
    await joinCommittee("noise", tanod.id, stranger.id);
    const body = { categoryCode: "noise", description: "Loud karaoke past midnight every night.", purokId: 4, hideIdentity: true };
    const id = reportDetailSchema.parse((await as(owner.clerkId).post("/v1/reports", body).expect(201)).body).id;
    const path = `/v1/staff/reports/${id}`;
    await as(staff.clerkId).post(`${path}/action`, { action: "assign", assigneeId: tanod.id }).expect(200);

    // A note, retried with the same Idempotency-Key, is saved once.
    const key = randomUUID();
    const note = (clerkId: string, text: string, k = randomUUID()) =>
      request(app).post(`${path}/notes`).set("x-test-user", clerkId).set("Idempotency-Key", k).send({ body: text });
    await note(staff.clerkId, "Neighbors confirmed it by phone.", key).expect(201);
    const again = staffReportDetailSchema.parse((await note(staff.clerkId, "Neighbors confirmed it by phone.", key).expect(201)).body);
    expect(again.notes).toEqual([expect.objectContaining({ authorName: "Desk Reyes", body: "Neighbors confirmed it by phone." })]);
    expect((await note(staff.clerkId, "   ")).status).toBe(400);

    // The assignee reads and adds notes; someone not assigned can't; the reporter never sees them.
    const forTanod = staffReportDetailSchema.parse((await note(tanod.clerkId, "Talked to the household.").expect(201)).body);
    expect(forTanod.notes.map((n) => n.body)).toEqual(["Neighbors confirmed it by phone.", "Talked to the household."]);
    expect(forTanod.reporterFlagged).toBeNull(); // Tanod can't flag
    await note(stranger.clerkId, "Not mine").expect(404);
    const own = (await as(owner.clerkId).get(`/v1/reports/${id}`).expect(200)).body as Record<string, unknown>;
    expect(own).not.toHaveProperty("notes");
    expect(JSON.stringify(own)).not.toContain("Neighbors confirmed");

    // Flagging: staff only, needs a reason, works without revealing the reporter, and blocks new reports.
    expect(errorOf((await as(tanod.clerkId).post(`${path}/flag-reporter`, { flagged: true, reason: "x" })).body).code).toBe("FORBIDDEN");
    expect((await as(staff.clerkId).post(`${path}/flag-reporter`, { flagged: true })).status).toBe(400);
    const flagged = staffReportDetailSchema.parse(
      (await as(staff.clerkId).post(`${path}/flag-reporter`, { flagged: true, reason: "Repeated false reports." }).expect(200)).body,
    );
    expect(flagged.reporterFlagged).toBe(true);
    await as(staff.clerkId).post(`${path}/flag-reporter`, { flagged: true, reason: "again" }).expect(200); // no-op
    const flagAudits = await db
      .select()
      .from(auditLogs)
      .where(and(eq(auditLogs.entityId, owner.id), eq(auditLogs.action, "resident.flag")));
    expect(flagAudits).toHaveLength(1);
    expect(flagAudits[0]?.after).toMatchObject({ reason: "Repeated false reports." });
    const notice = await latestNotice(owner.id, "resident_flagged");
    expect(notice).toMatchObject({ titleKey: "notifications.types.reportingPaused.title" });
    expect(JSON.stringify(notice?.params)).not.toContain("false reports");

    const blocked = await as(owner.clerkId).post("/v1/reports", body);
    expect(blocked.status).toBe(403);
    expect(errorOf(blocked.body).message_key).toBe("errors.reportBlocked");

    // The resident record shows the flag; unflagging there lets them report again. Staff can't flag themselves.
    const record = residentDetailSchema.parse((await as(staff.clerkId).get(`/v1/staff/residents/${owner.id}`).expect(200)).body);
    expect(record).toMatchObject({ flagReason: "Repeated false reports." });
    expect(record.flaggedAt).not.toBeNull();
    await as(staff.clerkId).post(`/v1/staff/residents/${staff.id}/flag`, { flagged: true, reason: "test" }).expect(403);
    const cleared = residentDetailSchema.parse(
      (await as(staff.clerkId).post(`/v1/staff/residents/${owner.id}/flag`, { flagged: false }).expect(200)).body,
    );
    expect(cleared).toMatchObject({ flaggedAt: null, flagReason: null });
    expect(await latestNotice(owner.id, "resident_unflagged")).toBeDefined();
    await as(owner.clerkId).post("/v1/reports", body).expect(201);
  });

  it("Super Admin manages committee members; assignment follows the category's committee", async () => {
    const admin = await person("Adela", "super_admin");
    const staff = await person("Front", "staff");
    const member = await person("Mario", "tanod");
    const outsider = await person("Pedro", "tanod");
    const resident = await person("Carmen");
    const [infra] = await db.select().from(reportCategories).where(eq(reportCategories.code, "drainage"));
    const committeeId = infra!.defaultCommitteeId!;
    const base = `/v1/staff/committees/${committeeId}/members`;

    // Only committees.manage can see or change committees.
    await as(staff.clerkId).get("/v1/staff/committees").expect(403);
    await as(staff.clerkId).post(base, { userId: member.id }).expect(403);

    const list = committeesSchema.parse((await as(admin.clerkId).get("/v1/staff/committees").expect(200)).body);
    expect(list.find((c) => c.id === committeeId)?.categoryCodes).toEqual(expect.arrayContaining(["drainage", "road_damage"]));

    // Only people whose role handles reports can join; adding twice is harmless and audited once.
    expect((await as(admin.clerkId).post(base, { userId: resident.id })).status).toBe(400);
    await as(admin.clerkId).post(base, { userId: member.id }).expect(200);
    const after = committeesSchema.parse((await as(admin.clerkId).post(base, { userId: member.id }).expect(200)).body);
    expect(after.find((c) => c.id === committeeId)?.members.map((m) => m.id)).toContain(member.id);
    const adds = await db
      .select()
      .from(auditLogs)
      .where(and(eq(auditLogs.action, "committee.member_add"), eq(auditLogs.actorId, admin.id)));
    expect(adds).toHaveLength(1);
    await as(admin.clerkId).post(`/v1/staff/committees/999999/members`, { userId: member.id }).expect(404);

    // A drainage report can now go only to the committee's members.
    const report = await as(resident.clerkId)
      .post("/v1/reports", { categoryCode: "drainage", description: "Canal overflowing onto the road.", purokId: 4 })
      .expect(201);
    const reportId = reportDetailSchema.parse(report.body).id;
    const options = reportAssignOptionsSchema.parse((await as(staff.clerkId).get(`/v1/staff/reports/${reportId}/assignees`).expect(200)).body);
    expect(options.fallback).toBe(false);
    expect(options.assignees.map((a) => a.id)).toContain(member.id);
    expect(options.assignees.map((a) => a.id)).not.toContain(outsider.id);
    const action = `/v1/staff/reports/${reportId}/action`;
    expect((await as(staff.clerkId).post(action, { action: "assign", assigneeId: outsider.id })).status).toBe(400);
    await as(staff.clerkId).post(action, { action: "assign", assigneeId: member.id }).expect(200);

    // Removing a member keeps their current report; removing again is 404.
    const removed = committeesSchema.parse((await request(app).delete(`${base}/${member.id}`).set("x-test-user", admin.clerkId).expect(200)).body);
    expect(removed.find((c) => c.id === committeeId)?.members.map((m) => m.id)).not.toContain(member.id);
    await request(app).delete(`${base}/${member.id}`).set("x-test-user", admin.clerkId).expect(404);
    const kept = staffReportDetailSchema.parse((await as(member.clerkId).get(`/v1/staff/reports/${reportId}`).expect(200)).body);
    expect(kept.assignee?.id).toBe(member.id);
  });

  it("Super Admin creates and renames committees; names stay unique; a retried create is safe", async () => {
    const admin = await person("Nena", "super_admin");
    const staff = await person("Rey", "staff");
    const create = (clerkId: string, name: string, key = randomUUID()) =>
      request(app).post("/v1/staff/committees").set("x-test-user", clerkId).set("Idempotency-Key", key).send({ name });

    await create(staff.clerkId, testCommittee).expect(403);
    expect((await create(admin.clerkId, " ")).status).toBe(400);
    await request(app).post("/v1/staff/committees").set("x-test-user", admin.clerkId).send({ name: testCommittee }).expect(400);

    const key = randomUUID();
    const made = committeesSchema.parse((await create(admin.clerkId, testCommittee, key).expect(201)).body);
    const mine = made.find((c) => c.name === testCommittee);
    expect(mine).toMatchObject({ categoryCodes: [], members: [] });
    await create(admin.clerkId, testCommittee, key).expect(200); // retry: same committee, no error
    const dup = await create(admin.clerkId, testCommittee.toUpperCase());
    expect(dup.status).toBe(409);
    expect(errorOf(dup.body).message_key).toBe("errors.committeeNameTaken");
    expect((await db.select().from(committees).where(eq(committees.name, testCommittee))).length).toBe(1);

    const rename = (name: string, id = mine!.id) =>
      request(app).patch(`/v1/staff/committees/${id}`).set("x-test-user", admin.clerkId).send({ name });
    const renamed = committeesSchema.parse((await rename(`${testCommittee} renamed`).expect(200)).body);
    expect(renamed.some((c) => c.id === mine!.id && c.name === `${testCommittee} renamed`)).toBe(true);
    expect((await rename("Peace and Order")).status).toBe(409);
    await rename("Anything", 999999).expect(404);
    await request(app).patch(`/v1/staff/committees/${mine!.id}`).set("x-test-user", staff.clerkId).send({ name: "x y" }).expect(403);

    const trail = await db
      .select({ action: auditLogs.action })
      .from(auditLogs)
      .where(and(eq(auditLogs.entityId, String(mine!.id)), eq(auditLogs.entityType, "committee")));
    expect(trail.map((a) => a.action).sort()).toEqual(["committee.create", "committee.rename"]);
  });

  it("Super Admin deletes an unused committee (members go with it); one a problem type uses is refused", async () => {
    const admin = await person("Lorna", "super_admin");
    const staff = await person("Joel", "staff");
    const tanod = await person("Ramon", "tanod");
    const name = `${testCommittee} to delete`;
    const made = committeesSchema.parse(
      (await request(app).post("/v1/staff/committees").set("x-test-user", admin.clerkId).set("Idempotency-Key", randomUUID()).send({ name }).expect(201))
        .body,
    );
    const id = made.find((c) => c.name === name)!.id;
    await as(admin.clerkId).post(`/v1/staff/committees/${id}/members`, { userId: tanod.id }).expect(200);

    const del = (clerkId: string, committeeId: number) =>
      request(app).delete(`/v1/staff/committees/${committeeId}`).set("x-test-user", clerkId);
    await del(staff.clerkId, id).expect(403);

    // A committee a problem type points to can't go.
    const [garbage] = await db.select().from(reportCategories).where(eq(reportCategories.code, "garbage"));
    const used = await del(admin.clerkId, garbage!.defaultCommitteeId!);
    expect(used.status).toBe(409);
    expect(errorOf(used.body).message_key).toBe("errors.committeeInUse");

    const left = committeesSchema.parse((await del(admin.clerkId, id).expect(200)).body);
    expect(left.some((c) => c.id === id)).toBe(false);
    expect(await db.select().from(committeeMembers).where(eq(committeeMembers.committeeId, id))).toHaveLength(0);
    await del(admin.clerkId, id).expect(404);
    const [audited] = await db
      .select()
      .from(auditLogs)
      .where(and(eq(auditLogs.entityId, String(id)), eq(auditLogs.action, "committee.delete")));
    expect(audited?.before).toEqual({ name, members: [tanod.id] });
  });

  it("Super Admin points a problem type at another committee; assignment follows it", async () => {
    const admin = await person("Tess", "super_admin");
    const staff = await person("Gil", "staff");
    const member = await person("Oscar", "tanod");
    const resident = await person("Liza");
    const [stray] = await db.select().from(reportCategories).where(eq(reportCategories.code, "stray_animals"));
    strayOriginal = stray!.defaultCommitteeId;

    const name = `${testCommittee} mapped`;
    const made = committeesSchema.parse(
      (await request(app).post("/v1/staff/committees").set("x-test-user", admin.clerkId).set("Idempotency-Key", randomUUID()).send({ name }).expect(201))
        .body,
    );
    const target = made.find((c) => c.name === name)!.id;
    await as(admin.clerkId).post(`/v1/staff/committees/${target}/members`, { userId: member.id }).expect(200);

    const map = (clerkId: string, code: string, committeeId: unknown) =>
      request(app).patch(`/v1/staff/report-categories/${code}`).set("x-test-user", clerkId).send({ committeeId });
    await map(staff.clerkId, "stray_animals", target).expect(403);
    await map(admin.clerkId, "not_a_category", target).expect(404);
    expect((await map(admin.clerkId, "stray_animals", 999999)).status).toBe(400);
    expect((await map(admin.clerkId, "stray_animals", "x")).status).toBe(400);

    const after = committeesSchema.parse((await map(admin.clerkId, "stray_animals", target).expect(200)).body);
    expect(after.find((c) => c.id === target)?.categoryCodes).toEqual(["stray_animals"]);
    expect(after.find((c) => c.id === strayOriginal)?.categoryCodes ?? []).not.toContain("stray_animals");
    await map(admin.clerkId, "stray_animals", target).expect(200); // same again: no-op
    const audits = await db
      .select()
      .from(auditLogs)
      .where(and(eq(auditLogs.entityId, "stray_animals"), eq(auditLogs.action, "report_category.committee"), eq(auditLogs.actorId, admin.id)));
    expect(audits).toHaveLength(1);
    expect(audits[0]?.after).toEqual({ committeeId: target });

    // New stray-animal reports now go to the new committee's members; it can't be deleted while in use.
    const sent = await as(resident.clerkId)
      .post("/v1/reports", { categoryCode: "stray_animals", description: "Stray dogs chasing kids near school.", purokId: 4 })
      .expect(201);
    const reportId = reportDetailSchema.parse(sent.body).id;
    const options = reportAssignOptionsSchema.parse((await as(staff.clerkId).get(`/v1/staff/reports/${reportId}/assignees`).expect(200)).body);
    expect(options).toMatchObject({ committeeName: name, fallback: false });
    expect(options.assignees.map((a) => a.id)).toEqual([member.id]);
    await request(app).delete(`/v1/staff/committees/${target}`).set("x-test-user", admin.clerkId).expect(409);

    // Put it back now (afterAll does too, in case this test fails part-way).
    await map(admin.clerkId, "stray_animals", strayOriginal).expect(200);
  });
});

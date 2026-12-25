import { committeeMembers, committees, profiles, puroks, reportCategories, reportNotes, reportPhotos, reports, rolePermissions, roles, users, type Database } from "@abucaynon/db";
import {
  REPORT_OPEN_STATUSES,
  type FlagUserData,
  type ReportAction,
  type ReportActionData,
  type ReportAssignee,
  type ReportAssignOptions,
  type ReportStatus,
  type StaffReportDetail,
  type StaffReportItem,
  type StaffReportsQuery,
} from "@abucaynon/shared";
import { aliasedTable, and, asc, eq, gt, inArray, isNull, or, sql, type SQL } from "drizzle-orm";

import { audit } from "../../lib/audit";
import { decodeCursor, paginate } from "../../lib/cursor";
import { errors } from "../../lib/errors";
import { transitionReport } from "../../lib/state-machine";
import type { PhotoStorage } from "../../lib/storage";
import type { CurrentUser } from "../../types";
import { fullName, setUserFlag } from "../staff/residents";
import { findReport, reportDetail, type ReportRow } from "./service";

type Viewer = Pick<CurrentUser, "id" | "permissions">;
type Actor = Viewer & { ip?: string };

const can = (v: Viewer, key: Viewer["permissions"][number]) => v.permissions.includes(key);

/** Staff with reports.view_all see every report; officials and Tanod only theirs. */
function scopeFor(viewer: Viewer): SQL | undefined {
  return can(viewer, "reports.view_all") ? undefined : eq(reports.assignedTo, viewer.id);
}

const assigneeProfile = aliasedTable(profiles, "assignee_profile");
const assigneeName = sql<string | null>`nullif(concat_ws(' ', ${assigneeProfile.firstName}, ${assigneeProfile.lastName}), '')`;

/** The reports board, oldest first (the longest-waiting report is on top). */
export async function listStaffReports(db: Database, viewer: Viewer, q: StaffReportsQuery) {
  const statuses: ReportStatus[] = q.status === "open" ? [...REPORT_OPEN_STATUSES] : [q.status];
  const where: (SQL | undefined)[] = [inArray(reports.status, statuses), scopeFor(viewer)];
  if (q.categoryCode) where.push(eq(reportCategories.code, q.categoryCode));
  if (q.purokId) where.push(eq(reports.purokId, q.purokId));
  const after = decodeCursor(q.cursor);
  if (after) where.push(or(gt(reports.createdAt, after.at), and(eq(reports.createdAt, after.at), gt(reports.id, after.id))));

  const rows = await db
    .select({
      id: reports.id,
      categoryCode: reportCategories.code,
      status: reports.status,
      purokName: puroks.name,
      photoCount: sql<number>`(SELECT count(*)::int FROM ${reportPhotos} WHERE ${reportPhotos.reportId} = ${reports.id})`,
      latitude: reports.latitude,
      assigneeName,
      createdAt: reports.createdAt,
    })
    .from(reports)
    .innerJoin(reportCategories, eq(reports.categoryId, reportCategories.id))
    .innerJoin(puroks, eq(reports.purokId, puroks.id))
    .leftJoin(assigneeProfile, eq(assigneeProfile.userId, reports.assignedTo))
    .where(and(...where))
    .orderBy(asc(reports.createdAt), asc(reports.id))
    .limit(q.limit + 1);
  const page = paginate(rows, q.limit, (r) => ({ at: r.createdAt, id: r.id }));
  return {
    items: page.items.map(
      ({ latitude, createdAt, ...r }): StaffReportItem => ({ ...r, hasLocation: latitude !== null, createdAt: createdAt.toISOString() }),
    ),
    nextCursor: page.nextCursor,
  };
}

/** Who may take an action at all: assigning and closing are staff moderation; the assignee works the report. */
function permitted(viewer: Viewer, action: ReportAction, assignedTo: string | null): boolean {
  if (can(viewer, "reports.assign")) return true;
  return (action === "start" || action === "resolve") && can(viewer, "reports.handle_assigned") && assignedTo === viewer.id;
}

const FROM: Record<ReportAction, readonly ReportStatus[]> = {
  assign: ["received", "assigned"],
  start: ["assigned"],
  resolve: ["in_progress"],
  close: ["received", "assigned", "in_progress", "resolved"],
};

/** What this viewer may do with the report now (the API re-checks on every action). */
function allowedActions(viewer: Viewer, r: Pick<ReportRow, "status" | "assignedTo">): ReportAction[] {
  return (Object.keys(FROM) as ReportAction[]).filter((a) => FROM[a].includes(r.status) && permitted(viewer, a, r.assignedTo));
}

async function nameOf(db: Database, userId: string | null) {
  if (!userId) return null;
  const [row] = await db.select({ name: fullName }).from(profiles).where(eq(profiles.userId, userId));
  return row ? { id: userId, name: row.name } : null;
}

/**
 * One report for staff. A reporter who chose "hide my name" stays hidden unless the
 * caller holds reports.view_reporter_identity. Every view is audited, noting whether
 * a hidden identity was shown.
 */
export async function getStaffReport(db: Database, storage: PhotoStorage, viewer: Actor, reportId: string): Promise<StaffReportDetail> {
  const r = await findReport(db, reportId, scopeFor(viewer));
  const showReporter = !r.hideIdentity || can(viewer, "reports.view_reporter_identity");
  const [detail, reporter, assignee, notes, reporterFlagged] = await Promise.all([
    reportDetail(db, storage, r),
    showReporter ? nameOf(db, r.userId) : null,
    nameOf(db, r.assignedTo),
    notesOf(db, r.id),
    can(viewer, "reports.assign") ? flaggedState(db, r.userId) : null,
  ]);
  await db.transaction((tx) =>
    audit(tx, {
      actorId: viewer.id,
      action: "report.view",
      entityType: "report",
      entityId: r.id,
      after: { hiddenIdentityShown: r.hideIdentity && showReporter },
      ip: viewer.ip,
    }),
  );
  return { ...detail, reporter, assignee, actions: allowedActions(viewer, r), notes, reporterFlagged };
}

const noteAuthor = aliasedTable(profiles, "note_author");

async function notesOf(db: Database, reportId: string) {
  const rows = await db
    .select({
      id: reportNotes.id,
      authorName: sql<string | null>`nullif(concat_ws(' ', ${noteAuthor.firstName}, ${noteAuthor.lastName}), '')`,
      body: reportNotes.body,
      at: reportNotes.createdAt,
    })
    .from(reportNotes)
    .leftJoin(noteAuthor, eq(noteAuthor.userId, reportNotes.authorId))
    .where(eq(reportNotes.reportId, reportId))
    .orderBy(asc(reportNotes.createdAt), asc(reportNotes.id));
  return rows.map((n) => ({ ...n, at: n.at.toISOString() }));
}

/** null when the account was deleted (nothing left to flag). */
async function flaggedState(db: Database, userId: string) {
  const [row] = await db
    .select({ flaggedAt: users.flaggedAt })
    .from(users)
    .where(and(eq(users.id, userId), isNull(users.deletedAt)));
  return row ? row.flaggedAt !== null : null;
}

/**
 * Adds an internal note. Anyone who can open the report on the staff side may add one
 * (staff, the assigned official or Tanod). A retried save with the same key is a no-op.
 */
export async function addReportNote(db: Database, actor: Actor, reportId: string, body: string, idempotencyKey: string) {
  const r = await findReport(db, reportId, scopeFor(actor));
  await db.transaction(async (tx) => {
    const [note] = await tx
      .insert(reportNotes)
      .values({ reportId: r.id, authorId: actor.id, body, idempotencyKey })
      .onConflictDoNothing({ target: [reportNotes.authorId, reportNotes.idempotencyKey] })
      .returning({ id: reportNotes.id });
    if (!note) return;
    await audit(tx, {
      actorId: actor.id,
      action: "report.note",
      entityType: "report",
      entityId: r.id,
      after: { noteId: note.id },
      ip: actor.ip,
    });
  });
}

/** Flags or unflags the person who sent the report, without revealing who they are. */
export async function flagReporter(db: Database, actor: Actor, reportId: string, input: FlagUserData) {
  const r = await findReport(db, reportId, scopeFor(actor));
  await db.transaction((tx) => setUserFlag(tx, actor, r.userId, input));
}

/**
 * Users who can be given reports: their role holds reports.handle_assigned. With
 * `committeeId`, only that committee's members.
 */
export async function listAssignees(db: Database, committeeId?: number): Promise<ReportAssignee[]> {
  const base = db
    .select({ id: users.id, name: fullName, role: roles.key })
    .from(users)
    .innerJoin(roles, eq(users.roleId, roles.id))
    .innerJoin(rolePermissions, and(eq(rolePermissions.roleId, roles.id), eq(rolePermissions.permissionKey, "reports.handle_assigned")))
    .innerJoin(profiles, eq(profiles.userId, users.id))
    .$dynamic();
  const scoped =
    committeeId === undefined
      ? base
      : base.innerJoin(committeeMembers, and(eq(committeeMembers.userId, users.id), eq(committeeMembers.committeeId, committeeId)));
  return scoped.where(isNull(users.deletedAt)).orderBy(asc(profiles.lastName), asc(profiles.firstName)) as Promise<ReportAssignee[]>;
}

/**
 * Who this report can go to: the eligible members of its category's committee
 * (SPEC §3B). Until that committee has members, everyone eligible is offered
 * (`fallback`), so reports never get stuck while committees are being set up.
 */
export async function assignOptions(db: Database, reportId: string): Promise<ReportAssignOptions> {
  if (!/^[0-9a-f-]{36}$/i.test(reportId)) throw errors.notFound();
  const [row] = await db
    .select({ committeeId: committees.id, committeeName: committees.name })
    .from(reports)
    .innerJoin(reportCategories, eq(reports.categoryId, reportCategories.id))
    .leftJoin(committees, eq(committees.id, reportCategories.defaultCommitteeId))
    .where(eq(reports.id, reportId));
  if (!row) throw errors.notFound();
  const members = row.committeeId === null ? [] : await listAssignees(db, row.committeeId);
  if (members.length > 0) return { committeeName: row.committeeName, fallback: false, assignees: members };
  return { committeeName: row.committeeName, fallback: true, assignees: await listAssignees(db) };
}

const TARGET: Record<ReportAction, ReportStatus> = { assign: "assigned", start: "in_progress", resolve: "resolved", close: "closed" };

export async function processReport(db: Database, actor: Actor, reportId: string, input: ReportActionData) {
  const r = await findReport(db, reportId, scopeFor(actor));
  if (!permitted(actor, input.action, r.assignedTo)) throw errors.forbidden();
  if (input.action === "assign") {
    const ok = (await assignOptions(db, r.id)).assignees.some((a) => a.id === input.assigneeId);
    if (!ok) throw errors.validation({ fields: { assigneeId: "validation.invalid" } });
  }
  await db.transaction((tx) =>
    transitionReport(tx, {
      reportId: r.id,
      to: TARGET[input.action],
      actorId: actor.id,
      remark: input.remark ?? null,
      assignedTo: input.action === "assign" ? input.assigneeId : undefined,
      ip: actor.ip,
      // Checked on the locked row, so a stale screen can't act on a report that moved.
      check: (row) => {
        if (!allowedActions(actor, row).includes(input.action)) throw errors.conflict("errors.reportChanged");
      },
    }),
  );
}

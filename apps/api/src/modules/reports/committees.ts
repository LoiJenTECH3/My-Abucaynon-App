import { committeeMembers, committees, reportCategories, type Database } from "@abucaynon/db";
import type { Committee, ReportCategoryCode } from "@abucaynon/shared";
import { and, asc, eq, sql } from "drizzle-orm";

import { audit } from "../../lib/audit";
import { errors } from "../../lib/errors";
import { listAssignees } from "./staff";

type Actor = { id: string; ip?: string };

/** Every committee with the problem types it handles and its members (committees.manage). */
export async function listCommittees(db: Database): Promise<Committee[]> {
  const [rows, categories, memberships, people] = await Promise.all([
    db.select().from(committees).orderBy(asc(committees.name)),
    db.select({ code: reportCategories.code, committeeId: reportCategories.defaultCommitteeId }).from(reportCategories),
    db.select().from(committeeMembers),
    listAssignees(db),
  ]);
  // Members whose role no longer handles reports drop out of the list (and of assignment).
  const byId = new Map(people.map((p) => [p.id, p]));
  return rows.map((c) => ({
    id: c.id,
    name: c.name,
    categoryCodes: categories.filter((k) => k.committeeId === c.id).map((k) => k.code),
    members: memberships
      .filter((m) => m.committeeId === c.id)
      .flatMap((m) => byId.get(m.userId) ?? [])
      .sort((a, b) => a.name.localeCompare(b.name)),
  }));
}

async function committeeExists(db: Database, id: number) {
  const [row] = await db.select({ id: committees.id }).from(committees).where(eq(committees.id, id));
  if (!row) throw errors.notFound();
}

/** Adds an official or Tanod to a committee. Adding someone already on it changes nothing. */
export async function addCommitteeMember(db: Database, actor: Actor, committeeId: number, userId: string) {
  await committeeExists(db, committeeId);
  if (!(await listAssignees(db)).some((a) => a.id === userId)) {
    throw errors.validation({ fields: { userId: "validation.committeeMember" } });
  }
  await db.transaction(async (tx) => {
    const [added] = await tx
      .insert(committeeMembers)
      .values({ committeeId, userId })
      .onConflictDoNothing()
      .returning({ userId: committeeMembers.userId });
    if (!added) return;
    await audit(tx, {
      actorId: actor.id,
      action: "committee.member_add",
      entityType: "committee",
      entityId: String(committeeId),
      after: { userId },
      ip: actor.ip,
    });
  });
}

/** Takes someone off a committee. Reports already assigned to them stay with them. */
export async function removeCommitteeMember(db: Database, actor: Actor, committeeId: number, userId: string) {
  await db.transaction(async (tx) => {
    const [removed] = await tx
      .delete(committeeMembers)
      .where(and(eq(committeeMembers.committeeId, committeeId), eq(committeeMembers.userId, userId)))
      .returning({ userId: committeeMembers.userId });
    if (!removed) throw errors.notFound();
    await audit(tx, {
      actorId: actor.id,
      action: "committee.member_remove",
      entityType: "committee",
      entityId: String(committeeId),
      before: { userId },
      ip: actor.ip,
    });
  });
}

/** Same name, ignoring case and spaces at the ends: "peace and order" = "Peace and Order". */
async function nameTaken(db: Database, name: string, exceptId?: number) {
  const rows = await db
    .select({ id: committees.id })
    .from(committees)
    .where(sql`lower(${committees.name}) = lower(${name})`);
  return rows.some((r) => r.id !== exceptId);
}

const isUniqueViolation = (err: unknown) => (err as { code?: string }).code === "23505";
const nameConflict = () => errors.conflict("errors.committeeNameTaken");

/** Creates an empty committee (no problem types point to it yet). Returns false for a retried key. */
export async function createCommittee(db: Database, actor: Actor, name: string, idempotencyKey: string): Promise<boolean> {
  const [existing] = await db.select({ id: committees.id }).from(committees).where(eq(committees.idempotencyKey, idempotencyKey));
  if (existing) return false;
  if (await nameTaken(db, name)) throw nameConflict();
  await db
    .transaction(async (tx) => {
      const [row] = await tx.insert(committees).values({ name, idempotencyKey }).returning({ id: committees.id });
      if (!row) throw new Error("committee insert returned no row");
      await audit(tx, { actorId: actor.id, action: "committee.create", entityType: "committee", entityId: String(row.id), after: { name }, ip: actor.ip });
    })
    .catch((err: unknown) => {
      // Two admins raced for the same name (or the same retried key, caught on the next try).
      throw isUniqueViolation(err) ? nameConflict() : err;
    });
  return true;
}

export async function renameCommittee(db: Database, actor: Actor, id: number, name: string) {
  if (await nameTaken(db, name, id)) throw nameConflict();
  await db
    .transaction(async (tx) => {
      const [before] = await tx.select({ name: committees.name }).from(committees).where(eq(committees.id, id)).for("update");
      if (!before) throw errors.notFound();
      if (before.name === name) return;
      await tx.update(committees).set({ name }).where(eq(committees.id, id));
      await audit(tx, {
        actorId: actor.id,
        action: "committee.rename",
        entityType: "committee",
        entityId: String(id),
        before: { name: before.name },
        after: { name },
        ip: actor.ip,
      });
    })
    .catch((err: unknown) => {
      throw isUniqueViolation(err) ? nameConflict() : err;
    });
}

/**
 * Deletes a committee no problem type points to (otherwise its reports would have
 * no committee). Its members go with it; reports already assigned keep their assignee.
 */
export async function deleteCommittee(db: Database, actor: Actor, id: number) {
  await db.transaction(async (tx) => {
    const [row] = await tx.select({ name: committees.name }).from(committees).where(eq(committees.id, id)).for("update");
    if (!row) throw errors.notFound();
    const [used] = await tx
      .select({ code: reportCategories.code })
      .from(reportCategories)
      .where(eq(reportCategories.defaultCommitteeId, id))
      .limit(1);
    if (used) throw errors.conflict("errors.committeeInUse");
    const members = await tx.select({ userId: committeeMembers.userId }).from(committeeMembers).where(eq(committeeMembers.committeeId, id));
    await tx.delete(committees).where(eq(committees.id, id));
    await audit(tx, {
      actorId: actor.id,
      action: "committee.delete",
      entityType: "committee",
      entityId: String(id),
      before: { name: row.name, members: members.map((m) => m.userId) },
      ip: actor.ip,
    });
  });
}

/**
 * Points a problem type at a committee: its new reports are offered to that
 * committee's members. Reports already assigned keep their assignee.
 */
export async function setCategoryCommittee(db: Database, actor: Actor, code: ReportCategoryCode, committeeId: number) {
  await db.transaction(async (tx) => {
    const [category] = await tx
      .select({ id: reportCategories.id, committeeId: reportCategories.defaultCommitteeId })
      .from(reportCategories)
      .where(eq(reportCategories.code, code))
      .for("update");
    if (!category) throw errors.notFound();
    const [committee] = await tx.select({ id: committees.id }).from(committees).where(eq(committees.id, committeeId));
    if (!committee) throw errors.validation({ fields: { committeeId: "validation.invalid" } });
    if (category.committeeId === committeeId) return;
    await tx.update(reportCategories).set({ defaultCommitteeId: committeeId }).where(eq(reportCategories.id, category.id));
    await audit(tx, {
      actorId: actor.id,
      action: "report_category.committee",
      entityType: "report_category",
      entityId: code,
      before: { committeeId: category.committeeId },
      after: { committeeId },
      ip: actor.ip,
    });
  });
}

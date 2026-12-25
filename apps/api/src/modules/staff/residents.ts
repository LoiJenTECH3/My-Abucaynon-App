import { profiles, puroks, roles, users, type Database, type Tx } from "@abucaynon/db";
import type { FlagUserData, ResidentDetail, VerifyResidentData } from "@abucaynon/shared";
import { and, desc, eq, ilike, isNotNull, isNull, lt, or, sql, type SQL } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";

import { audit } from "../../lib/audit";
import { decodeCursor, paginate } from "../../lib/cursor";
import { errors } from "../../lib/errors";
import { notify } from "../../lib/push";

export const fullName = sql<string>`concat_ws(' ', ${profiles.firstName}, ${profiles.middleName}, ${profiles.lastName}, ${profiles.suffix})`;

/**
 * Residents directory: everyone with a profile, newest first. Every word of `q`
 * must appear somewhere in the full name, so "juan cruz" finds "Juan Santos Dela Cruz".
 */
export async function listResidents(
  db: Database,
  q: { cursor?: string; limit: number; q?: string; purokId?: number; verified?: boolean },
) {
  const where: SQL[] = [isNull(users.deletedAt)];
  for (const word of q.q?.split(/\s+/).filter(Boolean) ?? []) {
    where.push(ilike(fullName, `%${word.replace(/[%_\\]/g, (c) => `\\${c}`)}%`));
  }
  if (q.purokId) where.push(eq(profiles.purokId, q.purokId));
  if (q.verified !== undefined) where.push(q.verified ? isNotNull(users.verifiedAt) : isNull(users.verifiedAt));
  const after = decodeCursor(q.cursor);
  if (after) {
    const older = or(lt(users.createdAt, after.at), and(eq(users.createdAt, after.at), lt(users.id, after.id)));
    if (older) where.push(older);
  }

  const rows = await db
    .select({
      id: users.id,
      name: fullName,
      purokName: puroks.name,
      verifiedAt: users.verifiedAt,
      createdAt: users.createdAt,
    })
    .from(users)
    .innerJoin(profiles, eq(profiles.userId, users.id))
    .innerJoin(puroks, eq(profiles.purokId, puroks.id))
    .where(and(...where))
    .orderBy(desc(users.createdAt), desc(users.id))
    .limit(q.limit + 1);

  const page = paginate(rows, q.limit, (r) => ({ at: r.createdAt, id: r.id }));
  return {
    items: page.items.map((r) => ({
      id: r.id,
      name: r.name,
      purokName: r.purokName,
      verified: r.verifiedAt !== null,
      createdAt: r.createdAt.toISOString(),
    })),
    nextCursor: page.nextCursor,
  };
}

const verifier = alias(profiles, "verifier");

async function selectResident(tx: Tx, id: string): Promise<ResidentDetail | null> {
  const [row] = await tx
    .select({
      id: users.id,
      email: users.email,
      role: roles.key,
      verifiedAt: users.verifiedAt,
      flaggedAt: users.flaggedAt,
      flagReason: users.flagReason,
      createdAt: users.createdAt,
      verifierFirst: verifier.firstName,
      verifierLast: verifier.lastName,
      profile: profiles,
      purokName: puroks.name,
    })
    .from(users)
    .innerJoin(roles, eq(users.roleId, roles.id))
    .innerJoin(profiles, eq(profiles.userId, users.id))
    .innerJoin(puroks, eq(profiles.purokId, puroks.id))
    .leftJoin(verifier, eq(verifier.userId, users.verifiedBy))
    .where(and(eq(users.id, id), isNull(users.deletedAt)));
  if (!row) return null;
  const p = row.profile;
  return {
    id: row.id,
    email: row.email,
    role: row.role as ResidentDetail["role"],
    verifiedAt: row.verifiedAt?.toISOString() ?? null,
    verifiedByName: row.verifierFirst ? `${row.verifierFirst} ${row.verifierLast ?? ""}`.trim() : null,
    flaggedAt: row.flaggedAt?.toISOString() ?? null,
    flagReason: row.flagReason,
    createdAt: row.createdAt.toISOString(),
    firstName: p.firstName,
    middleName: p.middleName,
    lastName: p.lastName,
    suffix: p.suffix,
    birthdate: p.birthdate,
    sex: p.sex,
    civilStatus: p.civilStatus,
    purokId: p.purokId,
    purokName: row.purokName,
    addressLine: p.addressLine,
    phone: p.phone,
  };
}

/** Full resident record. Viewing PII is audited in the same transaction as the read. */
export function getResident(db: Database, actorId: string, id: string, ip: string | undefined) {
  return db.transaction(async (tx) => {
    const resident = await selectResident(tx, id);
    if (!resident) throw errors.notFound();
    await audit(tx, { actorId, action: "view", entityType: "resident", entityId: id, ip });
    return resident;
  });
}

/**
 * Staff tick Verified after checking an ID at the hall. Only the ID type and its
 * last 4 characters are kept, in the audit entry. The resident gets an inbox
 * notification, pushed to their phone after commit.
 */
export function verifyResident(db: Database, actorId: string, id: string, input: VerifyResidentData, ip: string | undefined) {
  return db.transaction(async (tx) => {
    const [target] = await tx
      .select({ verifiedAt: users.verifiedAt, hasProfile: profiles.userId })
      .from(users)
      .leftJoin(profiles, eq(profiles.userId, users.id))
      .where(and(eq(users.id, id), isNull(users.deletedAt)))
      .for("update", { of: users });
    if (!target?.hasProfile) throw errors.notFound();
    if (target.verifiedAt) throw errors.conflict("errors.alreadyVerified");
    if (id === actorId) throw errors.forbidden();

    const now = new Date();
    await tx.update(users).set({ verifiedAt: now, verifiedBy: actorId, updatedAt: now }).where(eq(users.id, id));
    await audit(tx, {
      actorId,
      action: "resident.verify",
      entityType: "resident",
      entityId: id,
      before: { verifiedAt: null },
      after: { verifiedAt: now.toISOString(), idType: input.idType, idLast4: input.idLast4 },
      ip,
    });
    await notify(tx, [id], {
      type: "resident_verified",
      entityType: "resident",
      entityId: id,
      titleKey: "notifications.types.residentVerified.title",
      bodyKey: "notifications.types.residentVerified.body",
      url: "/services",
    });

    const resident = await selectResident(tx, id);
    if (!resident) throw errors.notFound();
    return resident;
  });
}

/**
 * Flags or unflags a user (reports.assign). A flagged user can't send reports. The
 * reason stays internal (audit + resident record); the user is told only that
 * reporting is paused, or back. Setting the state it already has changes nothing.
 * Call requestPushDispatch() after the transaction commits.
 */
export async function setUserFlag(
  tx: Tx,
  actor: { id: string; ip?: string },
  userId: string,
  input: FlagUserData,
) {
  const [target] = await tx
    .select({ flaggedAt: users.flaggedAt, flagReason: users.flagReason })
    .from(users)
    .where(and(eq(users.id, userId), isNull(users.deletedAt)))
    .for("update");
  if (!target) throw errors.notFound();
  if (userId === actor.id) throw errors.forbidden();
  if ((target.flaggedAt !== null) === input.flagged) return;

  const flaggedAt = input.flagged ? new Date() : null;
  const flagReason = input.flagged ? (input.reason ?? null) : null;
  await tx.update(users).set({ flaggedAt, flagReason, updatedAt: new Date() }).where(eq(users.id, userId));
  await audit(tx, {
    actorId: actor.id,
    action: input.flagged ? "resident.flag" : "resident.unflag",
    entityType: "resident",
    entityId: userId,
    before: { flaggedAt: target.flaggedAt?.toISOString() ?? null, reason: target.flagReason },
    after: { flaggedAt: flaggedAt?.toISOString() ?? null, reason: flagReason },
    ip: actor.ip,
  });
  const notice = input.flagged ? "reportingPaused" : "reportingRestored";
  await notify(tx, [userId], {
    type: input.flagged ? "resident_flagged" : "resident_unflagged",
    entityType: "resident",
    entityId: userId,
    titleKey: `notifications.types.${notice}.title`,
    bodyKey: `notifications.types.${notice}.body`,
    url: "/services",
  });
}

/** Staff → resident record → Flag / Unflag. Returns the updated record. */
export function flagResident(db: Database, actor: { id: string; ip?: string }, id: string, input: FlagUserData) {
  return db.transaction(async (tx) => {
    await setUserFlag(tx, actor, id, input);
    const resident = await selectResident(tx, id);
    if (!resident) throw errors.notFound();
    return resident;
  });
}

import { lostFoundItems, users, type Database } from "@abucaynon/db";
import {
  LOST_FOUND_RULES,
  REPORT_RULES,
  TIMEZONE,
  type LostFoundCreateData,
  type LostFoundDetail,
  type LostFoundItem,
} from "@abucaynon/shared";
import { and, desc, eq, ilike, lt, or, sql, type SQL } from "drizzle-orm";

import { decodeCursor, paginate } from "../../lib/cursor";
import { errors } from "../../lib/errors";
import { storageUnavailable, type PhotoStorage } from "../../lib/storage";
import type { CurrentUser } from "../../types";

const DAY_MS = 24 * 60 * 60 * 1000;
const THUMB_WIDTH = 400;
const FULL_WIDTH = 1280;

/** Columns a board row may show: never the poster's identity or contact details. */
const publicColumns = {
  id: lostFoundItems.id,
  type: lostFoundItems.type,
  title: lostFoundItems.title,
  description: lostFoundItems.description,
  category: lostFoundItems.category,
  locationText: lostFoundItems.locationText,
  happenedOn: lostFoundItems.happenedOn,
  photoPath: lostFoundItems.photoPath,
  createdAt: lostFoundItems.createdAt,
};

type PublicRow = {
  id: string;
  type: "lost" | "found";
  title: string;
  description: string;
  category: string;
  locationText: string;
  happenedOn: string;
  photoPath: string | null;
  createdAt: Date;
};

function toItem(storage: PhotoStorage, r: PublicRow): LostFoundItem {
  return {
    id: r.id,
    type: r.type,
    title: r.title,
    description: r.description,
    category: r.category,
    locationText: r.locationText,
    happenedOn: r.happenedOn,
    thumbUrl: r.photoPath && storage.configured ? storage.signedUrl(r.photoPath, THUMB_WIDTH) : null,
    createdAt: r.createdAt.toISOString(),
  };
}

function olderThan(after: { at: Date; id: string } | null): SQL | undefined {
  if (!after) return undefined;
  return or(
    lt(lostFoundItems.createdAt, after.at),
    and(eq(lostFoundItems.createdAt, after.at), lt(lostFoundItems.id, after.id)),
  );
}

/** The public board: Open posts, newest first, with optional type and text filters. */
export async function listBoard(
  db: Database,
  storage: PhotoStorage,
  q: { cursor?: string; limit: number; type?: "lost" | "found"; text?: string },
) {
  const where: SQL[] = [eq(lostFoundItems.status, "open")];
  if (q.type) where.push(eq(lostFoundItems.type, q.type));
  if (q.text) {
    const term = `%${q.text.replace(/[%_\\]/g, (c) => `\\${c}`)}%`;
    const match = or(ilike(lostFoundItems.title, term), ilike(lostFoundItems.description, term));
    if (match) where.push(match);
  }
  const older = olderThan(decodeCursor(q.cursor));
  if (older) where.push(older);
  const rows = await db
    .select(publicColumns)
    .from(lostFoundItems)
    .where(and(...where))
    .orderBy(desc(lostFoundItems.createdAt), desc(lostFoundItems.id))
    .limit(q.limit + 1);
  const page = paginate(rows, q.limit, (r) => ({ at: r.createdAt, id: r.id }));
  return { items: page.items.map((r) => toItem(storage, r)), nextCursor: page.nextCursor };
}

/** The caller's own posts in any status. */
export async function listMine(db: Database, storage: PhotoStorage, userId: string, cursor: string | undefined, limit: number) {
  const where: SQL[] = [eq(lostFoundItems.userId, userId)];
  const older = olderThan(decodeCursor(cursor));
  if (older) where.push(older);
  const rows = await db
    .select({ ...publicColumns, status: lostFoundItems.status })
    .from(lostFoundItems)
    .where(and(...where))
    .orderBy(desc(lostFoundItems.createdAt), desc(lostFoundItems.id))
    .limit(limit + 1);
  const page = paginate(rows, limit, (r) => ({ at: r.createdAt, id: r.id }));
  return {
    items: page.items.map((r) => ({ ...toItem(storage, r), status: r.status })),
    nextCursor: page.nextCursor,
  };
}

/**
 * Creates a post (open 24/7). The happened-on date must be a real Manila date,
 * not in the future and at most a year back. The same Idempotency-Key returns
 * the post it already created.
 */
export async function createPost(
  db: Database,
  user: CurrentUser,
  input: LostFoundCreateData,
  idempotencyKey: string,
): Promise<{ id: string; created: boolean }> {
  return db.transaction(async (tx) => {
    await tx.select({ id: users.id }).from(users).where(eq(users.id, user.id)).for("update");
    const [existing] = await tx
      .select({ id: lostFoundItems.id })
      .from(lostFoundItems)
      .where(and(eq(lostFoundItems.userId, user.id), eq(lostFoundItems.idempotencyKey, idempotencyKey)));
    if (existing) return { id: existing.id, created: false };

    const today = (await tx.execute<{ d: string }>(sql`SELECT to_char(now() AT TIME ZONE ${TIMEZONE}, 'YYYY-MM-DD') AS d`))
      .rows[0]?.d;
    const happened = new Date(`${input.happenedOn}T00:00:00Z`);
    const todayDate = new Date(`${today}T00:00:00Z`);
    const realDate = !Number.isNaN(happened.getTime()) && happened.toISOString().slice(0, 10) === input.happenedOn;
    if (
      !realDate ||
      happened > todayDate ||
      todayDate.getTime() - happened.getTime() > LOST_FOUND_RULES.maxDaysAgo * DAY_MS
    ) {
      throw errors.validation({ fields: { happenedOn: "validation.lostFoundDate" } });
    }

    const [row] = await tx
      .insert(lostFoundItems)
      .values({
        userId: user.id,
        type: input.type,
        title: input.title,
        description: input.description,
        category: input.category,
        locationText: input.locationText,
        happenedOn: input.happenedOn,
        idempotencyKey,
      })
      .returning({ id: lostFoundItems.id });
    if (!row) throw new Error("lost & found insert returned no row");
    return { id: row.id, created: true };
  });
}

async function findPost(db: Database, postId: string) {
  if (!/^[0-9a-f-]{36}$/i.test(postId)) throw errors.notFound();
  const [row] = await db
    .select({ ...publicColumns, status: lostFoundItems.status, userId: lostFoundItems.userId, photoFileId: lostFoundItems.photoFileId })
    .from(lostFoundItems)
    .where(eq(lostFoundItems.id, postId));
  return row ?? null;
}

/** Open posts are visible to everyone with lostfound.read; other statuses only to the poster. */
export async function getPost(db: Database, storage: PhotoStorage, userId: string, postId: string): Promise<LostFoundDetail> {
  const row = await findPost(db, postId);
  const isMine = row?.userId === userId;
  if (!row || (row.status !== "open" && !isMine)) throw errors.notFound();
  return {
    ...toItem(storage, row),
    status: row.status,
    photoUrl: row.photoPath && storage.configured ? storage.signedUrl(row.photoPath, FULL_WIDTH) : null,
    isMine,
    canAddPhoto: isMine && row.status === "open" && row.photoFileId === null,
    archivesAt:
      row.status === "open" ? new Date(row.createdAt.getTime() + LOST_FOUND_RULES.archiveAfterDays * DAY_MS).toISOString() : null,
  };
}

const photoFolder = (postId: string) => `/lost-found/${postId}`;

async function ownOpenPostWithoutPhoto(db: Database, userId: string, postId: string) {
  const row = await findPost(db, postId);
  if (!row || row.userId !== userId) throw errors.notFound();
  if (row.status !== "open") throw errors.conflict("errors.lostFoundPhotoLocked");
  return row;
}

export async function photoUploadAuth(db: Database, storage: PhotoStorage, userId: string, postId: string) {
  if (!storage.configured) throw storageUnavailable();
  const row = await ownOpenPostWithoutPhoto(db, userId, postId);
  if (row.photoFileId) throw errors.conflict("errors.lostFoundPhotoFull");
  return { ...storage.uploadAuth(), folder: photoFolder(row.id), fileName: "photo-1.jpg", position: 0 };
}

/** Registers the uploaded photo after checking it with ImageKit (private, right folder, an image, not too big). */
export async function registerPhoto(
  db: Database,
  storage: PhotoStorage,
  userId: string,
  postId: string,
  fileId: string,
) {
  const row = await ownOpenPostWithoutPhoto(db, userId, postId);
  if (row.photoFileId === fileId) return;
  if (row.photoFileId) throw errors.conflict("errors.lostFoundPhotoFull");
  if (!storage.configured) throw storageUnavailable();

  const file = await storage.getFile(fileId);
  if (!file) throw errors.validation({ fields: { fileId: "errors.photoInvalid" } });
  const problems =
    !file.isPrivateFile ||
    !file.filePath.startsWith(`${photoFolder(row.id)}/`) ||
    !file.mime ||
    !(REPORT_RULES.photoMimeTypes as readonly string[]).includes(file.mime) ||
    file.size > REPORT_RULES.photoMaxBytes;
  if (problems) {
    await storage.deleteFile(file.fileId);
    throw errors.validation({ fields: { fileId: "errors.photoInvalid" } });
  }

  // Only the first photo wins if two uploads race.
  const updated = await db
    .update(lostFoundItems)
    .set({ photoFileId: file.fileId, photoPath: file.filePath })
    .where(and(eq(lostFoundItems.id, row.id), sql`${lostFoundItems.photoFileId} IS NULL`))
    .returning({ id: lostFoundItems.id });
  if (updated.length === 0) {
    await storage.deleteFile(file.fileId);
    throw errors.conflict("errors.lostFoundPhotoFull");
  }
}

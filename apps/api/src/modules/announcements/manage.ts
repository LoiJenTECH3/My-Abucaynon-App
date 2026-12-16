import { randomUUID } from "node:crypto";

import { announcements, users, type Database } from "@abucaynon/db";
import { REPORT_RULES, type AnnouncementData } from "@abucaynon/shared";
import { and, eq } from "drizzle-orm";

import { audit } from "../../lib/audit";
import { errors } from "../../lib/errors";
import { storageUnavailable, type PhotoStorage } from "../../lib/storage";
import { toAnnouncementDto } from "./routes";

/** Announcement (and activity) images are the only public files (AGENTS.md). */
const FOLDER = "/announcements";

export function announcementUploadAuth(storage: PhotoStorage) {
  if (!storage.configured) throw storageUnavailable();
  return { ...storage.uploadAuth(), folder: FOLDER, fileName: `${randomUUID()}.jpg`, position: 0 };
}

/** Checks an uploaded image with ImageKit itself; a bad one is deleted and refused. */
async function checkImage(storage: PhotoStorage, fileId: string) {
  if (!storage.configured) throw storageUnavailable();
  const file = await storage.getFile(fileId);
  const bad =
    !file ||
    file.isPrivateFile ||
    !file.filePath.startsWith(`${FOLDER}/`) ||
    !file.mime ||
    !(REPORT_RULES.photoMimeTypes as readonly string[]).includes(file.mime) ||
    file.size > REPORT_RULES.photoMaxBytes;
  if (bad) {
    if (file) await storage.deleteFile(file.fileId);
    throw errors.validation({ fields: { imageFileId: "errors.photoInvalid" } });
  }
  return { imagePath: file.filePath, imageFileId: file.fileId };
}

type Actor = { id: string; canPush: boolean; ip: string | undefined };

/** Returns the saved announcement and whether it now needs its urgent broadcast. */
export async function createAnnouncement(
  db: Database,
  storage: PhotoStorage,
  actor: Actor,
  input: AnnouncementData,
  idempotencyKey: string,
) {
  if (input.urgent && !actor.canPush) throw errors.forbidden();
  const image = input.imageFileId ? await checkImage(storage, input.imageFileId) : {};
  const { row, created: isNew } = await db.transaction(async (tx) => {
    // Locking the author serialises a double tap, so the key lookup below sees the first insert.
    await tx.select({ id: users.id }).from(users).where(eq(users.id, actor.id)).for("update");
    const [existing] = await tx
      .select()
      .from(announcements)
      .where(and(eq(announcements.authorId, actor.id), eq(announcements.idempotencyKey, idempotencyKey)));
    if (existing) return { row: existing, created: false };

    const [created] = await tx
      .insert(announcements)
      .values({
        title: input.title,
        body: input.body,
        category: input.category,
        pinned: input.pinned,
        urgent: input.urgent,
        authorId: actor.id,
        idempotencyKey,
        ...image,
      })
      .returning();
    if (!created) throw new Error("announcement insert returned no row");
    await audit(tx, { actorId: actor.id, action: "announcement.create", entityType: "announcement", entityId: created.id, after: input, ip: actor.ip });
    return { row: created, created: true };
  });
  return { announcement: toAnnouncementDto(row), created: isNew, broadcast: isNew && row.urgent };
}

export async function updateAnnouncement(db: Database, storage: PhotoStorage, actor: Actor, id: string, input: AnnouncementData) {
  const image =
    input.imageFileId === undefined ? undefined : input.imageFileId === null ? { imagePath: null, imageFileId: null } : await checkImage(storage, input.imageFileId);

  const { row, oldFileId } = await db.transaction(async (tx) => {
    const [before] = await tx.select().from(announcements).where(eq(announcements.id, id)).for("update");
    if (!before) throw errors.notFound();
    // Turning urgent on needs the push permission; an already-urgent post can still be edited.
    if (input.urgent && !before.urgent && !actor.canPush) throw errors.forbidden();
    const [after] = await tx
      .update(announcements)
      .set({ title: input.title, body: input.body, category: input.category, pinned: input.pinned, urgent: input.urgent, ...image })
      .where(eq(announcements.id, id))
      .returning();
    if (!after) throw errors.notFound();
    await audit(tx, {
      actorId: actor.id,
      action: "announcement.update",
      entityType: "announcement",
      entityId: id,
      before: { title: before.title, body: before.body, category: before.category, pinned: before.pinned, urgent: before.urgent, imagePath: before.imagePath },
      after: { title: after.title, body: after.body, category: after.category, pinned: after.pinned, urgent: after.urgent, imagePath: after.imagePath },
      ip: actor.ip,
    });
    const replaced = image && before.imageFileId && before.imageFileId !== after.imageFileId ? before.imageFileId : null;
    return { row: after, oldFileId: replaced };
  });
  // After commit: a failed cleanup must never undo the edit.
  if (oldFileId) await storage.deleteFile(oldFileId).catch(() => undefined);
  return { announcement: toAnnouncementDto(row), broadcast: row.urgent && row.broadcastAt === null };
}

/** Removes an announcement for good. The audit entry keeps what it said; its image is deleted after commit. */
export async function deleteAnnouncement(db: Database, storage: PhotoStorage, actor: Actor, id: string): Promise<void> {
  const fileId = await db.transaction(async (tx) => {
    const [before] = await tx.delete(announcements).where(eq(announcements.id, id)).returning();
    if (!before) throw errors.notFound();
    await audit(tx, {
      actorId: actor.id,
      action: "announcement.delete",
      entityType: "announcement",
      entityId: id,
      before: { title: before.title, body: before.body, category: before.category, pinned: before.pinned, urgent: before.urgent, imagePath: before.imagePath },
      ip: actor.ip,
    });
    return before.imageFileId;
  });
  // After commit: a failed cleanup must never bring the post back.
  if (fileId) await storage.deleteFile(fileId).catch(() => undefined);
}

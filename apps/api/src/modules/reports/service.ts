import {
  puroks,
  reportCategories,
  reportPhotos,
  reportStatusHistory,
  reports,
  users,
  type Database,
} from "@abucaynon/db";
import {
  REPORT_RULES,
  TIMEZONE,
  type ReportCreateData,
  type ReportDetail,
  type ReportSummary,
} from "@abucaynon/shared";
import { and, asc, count, desc, eq, gte, lt, or, sql, type SQL } from "drizzle-orm";

import { decodeCursor, paginate } from "../../lib/cursor";
import { AppError, errors } from "../../lib/errors";
import { checkPrivatePhoto, storageUnavailable, type PhotoStorage } from "../../lib/storage";
import type { CurrentUser } from "../../types";

/** Start of "today" in Manila, computed by Postgres so the app clock never matters. */
const startOfManilaDay = sql`(date_trunc('day', now() AT TIME ZONE ${TIMEZONE}) AT TIME ZONE ${TIMEZONE})`;

const photoCountSql = sql<number>`(SELECT count(*)::int FROM ${reportPhotos} WHERE ${reportPhotos.reportId} = ${reports.id})`;

/**
 * Creates a report for a verified resident. One transaction, with the user's row
 * locked so parallel submits are counted one at a time:
 *  - the same Idempotency-Key returns the report it already created;
 *  - flagged residents are refused;
 *  - at most REPORT_RULES.dailyLimit reports per Manila calendar day;
 *  - the first history row (→ Received) is written with the report.
 */
export async function createReport(
  db: Database,
  user: CurrentUser,
  input: ReportCreateData,
  idempotencyKey: string,
): Promise<{ id: string; created: boolean }> {
  return db.transaction(async (tx) => {
    await tx.select({ id: users.id }).from(users).where(eq(users.id, user.id)).for("update");

    const [existing] = await tx
      .select({ id: reports.id })
      .from(reports)
      .where(and(eq(reports.userId, user.id), eq(reports.idempotencyKey, idempotencyKey)));
    if (existing) return { id: existing.id, created: false };

    if (user.flagged) throw new AppError(403, "FORBIDDEN", "errors.reportBlocked");

    const [today] = await tx
      .select({ n: count() })
      .from(reports)
      .where(and(eq(reports.userId, user.id), gte(reports.createdAt, startOfManilaDay)));
    if ((today?.n ?? 0) >= REPORT_RULES.dailyLimit) throw errors.rateLimited("errors.reportDailyLimit");

    const [category] = await tx
      .select({ id: reportCategories.id })
      .from(reportCategories)
      .where(eq(reportCategories.code, input.categoryCode));
    if (!category) throw errors.validation({ fields: { categoryCode: "validation.required" } });

    const [row] = await tx
      .insert(reports)
      .values({
        userId: user.id,
        categoryId: category.id,
        description: input.description,
        purokId: input.purokId,
        landmark: input.landmark ?? null,
        hideIdentity: input.hideIdentity,
        latitude: input.location?.latitude ?? null,
        longitude: input.location?.longitude ?? null,
        locationAccuracyM: input.location?.accuracyM ?? null,
        idempotencyKey,
      })
      .returning({ id: reports.id });
    if (!row) throw new Error("report insert returned no row");

    await tx.insert(reportStatusHistory).values({ reportId: row.id, toStatus: "received", actorId: user.id });
    return { id: row.id, created: true };
  });
}

/** The caller's own reports, newest first, cursor-paginated. */
export async function listMyReports(db: Database, userId: string, cursor: string | undefined, limit: number) {
  const after = decodeCursor(cursor);
  const where: SQL[] = [eq(reports.userId, userId)];
  if (after) {
    const older = or(lt(reports.createdAt, after.at), and(eq(reports.createdAt, after.at), lt(reports.id, after.id)));
    if (older) where.push(older);
  }
  const rows = await db
    .select({
      id: reports.id,
      categoryCode: reportCategories.code,
      status: reports.status,
      purokName: puroks.name,
      photoCount: photoCountSql,
      latitude: reports.latitude,
      createdAt: reports.createdAt,
    })
    .from(reports)
    .innerJoin(reportCategories, eq(reports.categoryId, reportCategories.id))
    .innerJoin(puroks, eq(reports.purokId, puroks.id))
    .where(and(...where))
    .orderBy(desc(reports.createdAt), desc(reports.id))
    .limit(limit + 1);
  const page = paginate(rows, limit, (r) => ({ at: r.createdAt, id: r.id }));
  return {
    items: page.items.map(
      (r): ReportSummary => ({
        id: r.id,
        categoryCode: r.categoryCode,
        status: r.status,
        purokName: r.purokName,
        photoCount: r.photoCount,
        hasLocation: r.latitude !== null,
        createdAt: r.createdAt.toISOString(),
      }),
    ),
    nextCursor: page.nextCursor,
  };
}

/** Columns every report detail needs (resident and staff views). */
export const reportColumns = {
  id: reports.id,
  userId: reports.userId,
  assignedTo: reports.assignedTo,
  categoryCode: reportCategories.code,
  status: reports.status,
  description: reports.description,
  purokId: reports.purokId,
  purokName: puroks.name,
  landmark: reports.landmark,
  hideIdentity: reports.hideIdentity,
  latitude: reports.latitude,
  longitude: reports.longitude,
  accuracyM: reports.locationAccuracyM,
  createdAt: reports.createdAt,
};

/** One report by id, narrowed by `scope` (e.g. its owner). Anything else is "not found" (no IDOR hints). */
export async function findReport(db: Database, reportId: string, scope?: SQL) {
  if (!/^[0-9a-f-]{36}$/i.test(reportId)) throw errors.notFound();
  const [row] = await db
    .select(reportColumns)
    .from(reports)
    .innerJoin(reportCategories, eq(reports.categoryId, reportCategories.id))
    .innerJoin(puroks, eq(reports.purokId, puroks.id))
    .where(and(eq(reports.id, reportId), scope));
  if (!row) throw errors.notFound();
  return row;
}

export type ReportRow = Awaited<ReturnType<typeof findReport>>;

const ownReport = (db: Database, userId: string, reportId: string) => findReport(db, reportId, eq(reports.userId, userId));

async function photosOf(db: Database, reportId: string) {
  return db.select().from(reportPhotos).where(eq(reportPhotos.reportId, reportId)).orderBy(asc(reportPhotos.position));
}

/** The detail both residents and staff see: photos as short-lived signed URLs, history with public remarks. */
export async function reportDetail(db: Database, storage: PhotoStorage, r: ReportRow): Promise<ReportDetail> {
  const [photos, history] = await Promise.all([
    photosOf(db, r.id),
    db
      .select({ status: reportStatusHistory.toStatus, at: reportStatusHistory.createdAt, remark: reportStatusHistory.reason })
      .from(reportStatusHistory)
      .where(eq(reportStatusHistory.reportId, r.id))
      .orderBy(asc(reportStatusHistory.createdAt)),
  ]);
  return {
    id: r.id,
    categoryCode: r.categoryCode,
    status: r.status,
    purokId: r.purokId,
    purokName: r.purokName,
    description: r.description,
    landmark: r.landmark,
    hideIdentity: r.hideIdentity,
    location:
      r.latitude !== null && r.longitude !== null
        ? { latitude: r.latitude, longitude: r.longitude, accuracyM: r.accuracyM }
        : null,
    photoCount: photos.length,
    hasLocation: r.latitude !== null,
    photos: photos.map((p) => ({
      id: p.id,
      position: p.position,
      url: storage.configured ? storage.signedUrl(p.filePath, 1280) : null,
      thumbUrl: storage.configured ? storage.signedUrl(p.filePath, 400) : null,
    })),
    canAddPhotos: r.status === "received" && photos.length < REPORT_RULES.maxPhotos,
    history: history.map((h) => ({ status: h.status, at: h.at.toISOString(), remark: h.remark })),
    createdAt: r.createdAt.toISOString(),
  };
}

export async function getMyReport(db: Database, storage: PhotoStorage, userId: string, reportId: string): Promise<ReportDetail> {
  return reportDetail(db, storage, await ownReport(db, userId, reportId));
}

const photoFolder = (reportId: string) => `/reports/${reportId}`;

/** Photos can be added only while the report is still Received, up to 3. */
async function checkCanAddPhoto(db: Database, userId: string, reportId: string) {
  const r = await ownReport(db, userId, reportId);
  if (r.status !== "received") throw errors.conflict("errors.reportPhotosLocked");
  const photos = await photosOf(db, r.id);
  const used = new Set(photos.map((p) => p.position));
  const free = [0, 1, 2].filter((p) => p < REPORT_RULES.maxPhotos && !used.has(p));
  if (free.length === 0) throw errors.conflict("errors.reportPhotosFull");
  return { report: r, photos, free };
}

export async function photoUploadAuth(db: Database, storage: PhotoStorage, userId: string, reportId: string) {
  if (!storage.configured) throw storageUnavailable();
  const { report, free } = await checkCanAddPhoto(db, userId, reportId);
  const position = free[0] ?? 0;
  return {
    ...storage.uploadAuth(),
    folder: photoFolder(report.id),
    fileName: `photo-${position + 1}.jpg`,
    position,
  };
}

/**
 * Registers a photo the app uploaded straight to ImageKit. The file is checked
 * with ImageKit itself (private, in this report's folder, an image, not too big);
 * a file that fails is deleted. Registering the same file twice is a no-op.
 */
export async function registerPhoto(
  db: Database,
  storage: PhotoStorage,
  userId: string,
  reportId: string,
  input: { fileId: string; position: number },
) {
  const [already] = await db.select().from(reportPhotos).where(eq(reportPhotos.fileId, input.fileId));
  if (already) {
    if (already.reportId !== reportId) throw errors.notFound();
    await ownReport(db, userId, reportId);
    return;
  }

  if (!storage.configured) throw storageUnavailable();
  const { report, free } = await checkCanAddPhoto(db, userId, reportId);
  const file = await checkPrivatePhoto(storage, input.fileId, photoFolder(report.id));

  const position = free.includes(input.position) ? input.position : free[0];
  if (position === undefined) throw errors.conflict("errors.reportPhotosFull");
  try {
    await db.insert(reportPhotos).values({
      reportId: report.id,
      position,
      fileId: file.fileId,
      filePath: file.filePath,
      width: file.width,
      height: file.height,
      sizeBytes: file.size,
    });
  } catch (err) {
    // Two uploads raced for the last slot: keep storage tidy and report "full".
    if ((err as { code?: string }).code === "23505") {
      await storage.deleteFile(file.fileId);
      throw errors.conflict("errors.reportPhotosFull");
    }
    throw err;
  }
}

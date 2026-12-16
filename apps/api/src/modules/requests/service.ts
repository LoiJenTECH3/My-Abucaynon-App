import {
  documentRequests,
  documentTypes,
  profiles,
  puroks,
  requestAttachments,
  requestRefCounters,
  requestStatusHistory,
  users,
  type Database,
} from "@abucaynon/db";
import {
  REQUEST_OPEN_STATUSES,
  REQUEST_RULES,
  REQUEST_TRANSITIONS,
  TIMEZONE,
  documentFieldSchema,
  validateDocumentFields,
  type DocumentField,
  type DocumentType,
  type RequestCreateData,
  type RequestDetail,
  type RequestSummary,
  type RequestTurnaround,
  type RequestTransitionData,
  type StaffRequestDetail,
  type StaffRequestItem,
} from "@abucaynon/shared";
import { and, asc, desc, eq, gt, ilike, inArray, lt, or, sql, type SQL } from "drizzle-orm";
import { z } from "zod";

import { decodeCursor, paginate } from "../../lib/cursor";
import { audit } from "../../lib/audit";
import { errors } from "../../lib/errors";
import { transition } from "../../lib/state-machine";
import { checkPrivatePhoto, storageUnavailable, type PhotoStorage } from "../../lib/storage";
import type { CurrentUser } from "../../types";
import { fullName } from "../staff/residents";

const isUuid = (id: string) => /^[0-9a-f-]{36}$/i.test(id);

const fieldsSchema = z.array(documentFieldSchema);

/** A catalog row's field list; a malformed catalog entry counts as "no extra fields". */
function fieldsOf(raw: unknown): DocumentField[] {
  const parsed = fieldsSchema.safeParse(raw);
  return parsed.success ? parsed.data : [];
}

/** `fields` checked against the document type's catalog: numbers stored as numbers, empty optional ones dropped. */
function checkedFields(catalog: unknown, raw: RequestCreateData["fields"]): Record<string, string | number> {
  const defs = fieldsOf(catalog);
  const problems = validateDocumentFields(defs, raw);
  if (Object.keys(problems).length > 0) {
    throw errors.validation({ fields: Object.fromEntries(Object.entries(problems).map(([k, v]) => [`fields.${k}`, v])) });
  }
  const fields: Record<string, string | number> = {};
  for (const def of defs) {
    const value = raw[def.key];
    if (value === undefined || value === "") continue;
    fields[def.key] = def.type === "number" ? Number(value) : String(value);
  }
  return fields;
}

/** Active document types with the extra fields their form asks for. */
export async function listDocumentTypes(db: Database): Promise<DocumentType[]> {
  const rows = await db
    .select({ code: documentTypes.code, requiredFields: documentTypes.requiredFields })
    .from(documentTypes)
    .where(eq(documentTypes.active, true))
    .orderBy(asc(documentTypes.id));
  return rows.map((r) => ({ code: r.code, fields: fieldsOf(r.requiredFields) }));
}

/** ABC-YYYY-NNNNNN, from the per-year counter (the row is locked until the transaction ends). */
async function nextReferenceNo(tx: Parameters<Parameters<Database["transaction"]>[0]>[0]): Promise<string> {
  const year = Number(
    (await tx.execute<{ y: string }>(sql`SELECT to_char(now() AT TIME ZONE ${TIMEZONE}, 'YYYY') AS y`)).rows[0]?.y,
  );
  const [row] = await tx
    .insert(requestRefCounters)
    .values({ year, counter: 1 })
    .onConflictDoUpdate({ target: requestRefCounters.year, set: { counter: sql`${requestRefCounters.counter} + 1` } })
    .returning({ counter: requestRefCounters.counter });
  if (!row) throw new Error("reference counter returned no row");
  return `ABC-${year}-${String(row.counter).padStart(6, "0")}`;
}

/**
 * Submits a document request (open 24/7: no office-hours check here; only the
 * pickup is at the hall). One transaction with the user's row locked:
 *  - the same Idempotency-Key returns the request it already created;
 *  - the resident has a profile with a civil status (printed on every document);
 *  - `fields` must match the document type's catalog;
 *  - at most one open request per document type (partial unique index → 409);
 *  - the first history row (→ Submitted) is written with the request.
 */
export async function createRequest(
  db: Database,
  user: CurrentUser,
  input: RequestCreateData,
  idempotencyKey: string,
): Promise<{ id: string; created: boolean }> {
  try {
    return await db.transaction(async (tx) => {
      await tx.select({ id: users.id }).from(users).where(eq(users.id, user.id)).for("update");

      const [existing] = await tx
        .select({ id: documentRequests.id })
        .from(documentRequests)
        .where(and(eq(documentRequests.userId, user.id), eq(documentRequests.idempotencyKey, idempotencyKey)));
      if (existing) return { id: existing.id, created: false };

      const [profile] = await tx
        .select({ civilStatus: profiles.civilStatus })
        .from(profiles)
        .where(eq(profiles.userId, user.id));
      if (!profile) throw errors.profileRequired();
      if (!profile.civilStatus) throw errors.civilStatusRequired();

      const [type] = await tx
        .select({ id: documentTypes.id, requiredFields: documentTypes.requiredFields })
        .from(documentTypes)
        .where(and(eq(documentTypes.code, input.documentCode), eq(documentTypes.active, true)));
      if (!type) throw errors.validation({ fields: { documentCode: "errors.documentUnavailable" } });

      const fields = checkedFields(type.requiredFields, input.fields);

      const referenceNo = await nextReferenceNo(tx);
      const [row] = await tx
        .insert(documentRequests)
        .values({
          referenceNo,
          userId: user.id,
          documentTypeId: type.id,
          purposeCode: input.purposeCode,
          purpose: input.purposeCode === "other" ? (input.purposeOther ?? "") : "",
          fields,
          idempotencyKey,
        })
        .returning({ id: documentRequests.id });
      if (!row) throw new Error("request insert returned no row");

      await tx.insert(requestStatusHistory).values({ requestId: row.id, toStatus: "submitted", actorId: user.id });
      return { id: row.id, created: true };
    });
  } catch (err) {
    const pg = (err as { code?: string; constraint?: string; cause?: { code?: string; constraint?: string } }) ?? {};
    const code = pg.code ?? pg.cause?.code;
    const constraint = pg.constraint ?? pg.cause?.constraint;
    if (code === "23505" && constraint === "document_requests_one_open_uq") {
      throw errors.conflict("errors.requestOpenExists");
    }
    throw err;
  }
}

/**
 * Needs Info → the resident fixes the details and sends the request again
 * (SPEC §3A): fields and purpose are replaced, the status goes back to
 * Under Review, and a history row records it. The document type can't change.
 */
export async function resubmitRequest(db: Database, userId: string, requestId: string, input: RequestCreateData) {
  if (!isUuid(requestId)) throw errors.notFound();
  await db.transaction(async (tx) => {
    const [r] = await tx
      .select({ id: documentRequests.id, status: documentRequests.status, code: documentTypes.code, catalog: documentTypes.requiredFields })
      .from(documentRequests)
      .innerJoin(documentTypes, eq(documentRequests.documentTypeId, documentTypes.id))
      .where(and(eq(documentRequests.id, requestId), eq(documentRequests.userId, userId)))
      .for("update", { of: documentRequests });
    if (!r) throw errors.notFound();
    if (r.status !== "needs_info") throw errors.conflict("errors.requestNotNeedsInfo");
    if (input.documentCode !== r.code) throw errors.validation({ fields: { documentCode: "validation.invalid" } });

    const fields = checkedFields(r.catalog, input.fields);
    await tx
      .update(documentRequests)
      .set({
        fields,
        purposeCode: input.purposeCode,
        purpose: input.purposeCode === "other" ? (input.purposeOther ?? "") : "",
      })
      .where(eq(documentRequests.id, r.id));
    await transition(tx, { requestId: r.id, to: "under_review", actorId: userId });
  });
}

/** The caller's own requests, newest first, cursor-paginated. */
export async function listMyRequests(db: Database, userId: string, cursor: string | undefined, limit: number) {
  const after = decodeCursor(cursor);
  const where: SQL[] = [eq(documentRequests.userId, userId)];
  if (after) {
    const older = or(
      lt(documentRequests.createdAt, after.at),
      and(eq(documentRequests.createdAt, after.at), lt(documentRequests.id, after.id)),
    );
    if (older) where.push(older);
  }
  const rows = await db
    .select({
      id: documentRequests.id,
      referenceNo: documentRequests.referenceNo,
      documentCode: documentTypes.code,
      purposeCode: documentRequests.purposeCode,
      status: documentRequests.status,
      createdAt: documentRequests.createdAt,
    })
    .from(documentRequests)
    .innerJoin(documentTypes, eq(documentRequests.documentTypeId, documentTypes.id))
    .where(and(...where))
    .orderBy(desc(documentRequests.createdAt), desc(documentRequests.id))
    .limit(limit + 1);
  const page = paginate(rows, limit, (r) => ({ at: r.createdAt, id: r.id }));
  return {
    items: page.items.map((r): RequestSummary => ({ ...r, createdAt: r.createdAt.toISOString() })),
    nextCursor: page.nextCursor,
  };
}

/** Status, history and attachments of one request; `ownerId` limits it to that resident's own. */
async function loadRequest(db: Database, storage: PhotoStorage, requestId: string, ownerId?: string) {
  if (!isUuid(requestId)) throw errors.notFound();
  const where = [eq(documentRequests.id, requestId)];
  if (ownerId) where.push(eq(documentRequests.userId, ownerId));
  const [r] = await db
    .select({
      id: documentRequests.id,
      userId: documentRequests.userId,
      referenceNo: documentRequests.referenceNo,
      documentCode: documentTypes.code,
      purposeCode: documentRequests.purposeCode,
      purpose: documentRequests.purpose,
      fields: documentRequests.fields,
      status: documentRequests.status,
      createdAt: documentRequests.createdAt,
    })
    .from(documentRequests)
    .innerJoin(documentTypes, eq(documentRequests.documentTypeId, documentTypes.id))
    .where(and(...where));
  if (!r) throw errors.notFound();

  const [history, files] = await Promise.all([
    db
      .select({ status: requestStatusHistory.toStatus, at: requestStatusHistory.createdAt, reason: requestStatusHistory.reason })
      .from(requestStatusHistory)
      .where(eq(requestStatusHistory.requestId, r.id))
      .orderBy(asc(requestStatusHistory.createdAt)),
    attachmentsOf(db, r.id),
  ]);

  const fields = z.record(z.string(), z.union([z.string(), z.number()])).safeParse(r.fields);
  const detail: RequestDetail = {
    id: r.id,
    referenceNo: r.referenceNo,
    documentCode: r.documentCode,
    purposeCode: r.purposeCode,
    purposeOther: r.purposeCode === "other" && r.purpose ? r.purpose : null,
    fields: fields.success ? fields.data : {},
    status: r.status,
    history: history.map((h) => ({ status: h.status, at: h.at.toISOString(), reason: h.reason })),
    attachments: files.map((a) => ({
      id: a.id,
      position: a.position,
      url: storage.configured ? storage.signedUrl(a.filePath, 1280) : null,
      thumbUrl: storage.configured ? storage.signedUrl(a.filePath, 400) : null,
    })),
    canAddAttachments: ATTACHABLE.includes(r.status) && files.length < REQUEST_RULES.maxAttachments,
    createdAt: r.createdAt.toISOString(),
  };
  return { detail, userId: r.userId };
}

/** One of the caller's requests. Someone else's is "not found" (no IDOR hints). */
export async function getMyRequest(db: Database, storage: PhotoStorage, userId: string, requestId: string): Promise<RequestDetail> {
  return (await loadRequest(db, storage, requestId, userId)).detail;
}

// ── Attachments: up to 2 private photos of supporting papers ─────────

/** Papers can be added while the hall hasn't started on it, or when it asked for more. */
const ATTACHABLE: readonly string[] = ["submitted", "needs_info"];
const attachmentFolder = (requestId: string) => `/requests/${requestId}`;

async function attachmentsOf(db: Database, requestId: string) {
  return db.select().from(requestAttachments).where(eq(requestAttachments.requestId, requestId)).orderBy(asc(requestAttachments.position));
}

async function freeAttachmentSlots(db: Database, userId: string, requestId: string) {
  if (!isUuid(requestId)) throw errors.notFound();
  const [r] = await db
    .select({ id: documentRequests.id, status: documentRequests.status })
    .from(documentRequests)
    .where(and(eq(documentRequests.id, requestId), eq(documentRequests.userId, userId)));
  if (!r) throw errors.notFound();
  if (!ATTACHABLE.includes(r.status)) throw errors.conflict("errors.requestAttachmentsLocked");
  const used = new Set((await attachmentsOf(db, r.id)).map((a) => a.position));
  const free = [0, 1].filter((p) => p < REQUEST_RULES.maxAttachments && !used.has(p));
  if (free.length === 0) throw errors.conflict("errors.requestAttachmentsFull");
  return { requestId: r.id, free };
}

export async function attachmentUploadAuth(db: Database, storage: PhotoStorage, userId: string, requestId: string) {
  if (!storage.configured) throw storageUnavailable();
  const { free } = await freeAttachmentSlots(db, userId, requestId);
  const position = free[0] ?? 0;
  return { ...storage.uploadAuth(), folder: attachmentFolder(requestId), fileName: `attachment-${position + 1}.jpg`, position };
}

/** Saves a photo the app uploaded straight to ImageKit, after ImageKit confirms it. Registering it twice is a no-op. */
export async function registerAttachment(
  db: Database,
  storage: PhotoStorage,
  userId: string,
  requestId: string,
  input: { fileId: string; position: number },
) {
  const [already] = await db.select().from(requestAttachments).where(eq(requestAttachments.fileId, input.fileId));
  if (already) {
    if (already.requestId !== requestId) throw errors.notFound();
    await getMyRequest(db, storage, userId, requestId);
    return;
  }
  const { free } = await freeAttachmentSlots(db, userId, requestId);
  const file = await checkPrivatePhoto(storage, input.fileId, attachmentFolder(requestId));
  const position = free.includes(input.position) ? input.position : free[0];
  try {
    await db.insert(requestAttachments).values({ requestId, position: position ?? 0, fileId: file.fileId, filePath: file.filePath, sizeBytes: file.size });
  } catch (err) {
    // Two uploads raced for the last slot: keep storage tidy and report "full".
    const code = (err as { code?: string; cause?: { code?: string } }).code ?? (err as { cause?: { code?: string } }).cause?.code;
    if (code === "23505") {
      await storage.deleteFile(file.fileId);
      throw errors.conflict("errors.requestAttachmentsFull");
    }
    throw err;
  }
}

// ── Staff side: queue, detail, status changes ─────────────────────────

const REFERENCE = /^ABC-\d{4}-\d{6}$/i;

/**
 * The staff queue, oldest first (the longest wait on top). `q` is either a
 * reference number (typed, or typed by a barcode scanner at the counter) or
 * words of the resident's name.
 */
export async function listQueue(
  db: Database,
  q: { status: string; documentCode?: string; q?: string; cursor?: string; limit: number },
) {
  const where: SQL[] = [];
  const statuses = q.status === "open" ? [...REQUEST_OPEN_STATUSES] : [q.status as RequestSummary["status"]];
  const text = q.q?.trim();
  if (text && REFERENCE.test(text)) {
    // A scanned reference finds the request whatever its status.
    where.push(eq(documentRequests.referenceNo, text.toUpperCase()));
  } else {
    where.push(inArray(documentRequests.status, statuses));
    for (const word of text?.split(/\s+/).filter(Boolean) ?? []) {
      where.push(ilike(fullName, `%${word.replace(/[%_\\]/g, (c) => `\\${c}`)}%`));
    }
  }
  if (q.documentCode) where.push(eq(documentTypes.code, q.documentCode as RequestSummary["documentCode"]));
  const after = decodeCursor(q.cursor);
  if (after) {
    const newer = or(
      gt(documentRequests.createdAt, after.at),
      and(eq(documentRequests.createdAt, after.at), gt(documentRequests.id, after.id)),
    );
    if (newer) where.push(newer);
  }
  const rows = await db
    .select({
      id: documentRequests.id,
      referenceNo: documentRequests.referenceNo,
      documentCode: documentTypes.code,
      purposeCode: documentRequests.purposeCode,
      status: documentRequests.status,
      createdAt: documentRequests.createdAt,
      residentName: fullName,
      purokName: sql<string>`coalesce(${puroks.name}, '')`,
    })
    .from(documentRequests)
    .innerJoin(documentTypes, eq(documentRequests.documentTypeId, documentTypes.id))
    // Left joins: a deleted account's requests stay in the queue, without a name.
    .leftJoin(profiles, eq(profiles.userId, documentRequests.userId))
    .leftJoin(puroks, eq(profiles.purokId, puroks.id))
    .where(and(...where))
    .orderBy(asc(documentRequests.createdAt), asc(documentRequests.id))
    .limit(q.limit + 1);
  const page = paginate(rows, q.limit, (r) => ({ at: r.createdAt, id: r.id }));
  return {
    items: page.items.map((r): StaffRequestItem => ({ ...r, createdAt: r.createdAt.toISOString() })),
    nextCursor: page.nextCursor,
  };
}

/** A request with the resident's identity, for processing. Viewing it is audited (resident PII). */
export async function getForStaff(
  db: Database,
  storage: PhotoStorage,
  actor: { id: string; ip?: string },
  requestId: string,
): Promise<StaffRequestDetail> {
  const { detail, userId } = await loadRequest(db, storage, requestId);
  const [resident] = await db
    .select({
      name: fullName,
      birthdate: profiles.birthdate,
      purokName: puroks.name,
      addressLine: profiles.addressLine,
      verifiedAt: users.verifiedAt,
    })
    .from(users)
    .innerJoin(profiles, eq(profiles.userId, users.id))
    .innerJoin(puroks, eq(profiles.purokId, puroks.id))
    .where(eq(users.id, userId));
  await db.transaction((tx) =>
    audit(tx, { actorId: actor.id, action: "request.view", entityType: "request", entityId: detail.id, ip: actor.ip }),
  );
  return {
    ...detail,
    resident: {
      id: userId,
      // A deleted account keeps its requests under a pseudonymous id, with no name.
      name: resident?.name ?? "—",
      birthdate: resident?.birthdate ?? "",
      purokName: resident?.purokName ?? "",
      addressLine: resident?.addressLine ?? "",
      verified: resident?.verifiedAt != null,
    },
    nextStatuses: [...REQUEST_TRANSITIONS[detail.status]],
  };
}

/** Staff moves a request on (only along REQUEST_TRANSITIONS; Release needs the ID check). */
export async function processRequest(
  db: Database,
  actor: { id: string; ip?: string },
  requestId: string,
  input: RequestTransitionData,
) {
  if (!isUuid(requestId)) throw errors.notFound();
  await db.transaction((tx) =>
    transition(tx, { requestId, to: input.to, actorId: actor.id, reason: input.reason ?? null, ip: actor.ip }),
  );
}

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * Median hours from Submitted to the FIRST Ready for Pickup, for requests that
 * became ready in the last 7 days and in the 7 days before. Calendar hours:
 * nights and weekends when the hall is closed count too.
 */
export async function requestTurnaround(db: Database, now = new Date()): Promise<RequestTurnaround> {
  const at = (ms: number) => sql`${new Date(now.getTime() - ms).toISOString()}::timestamptz`;
  const ready = db
    .select({
      requestId: requestStatusHistory.requestId,
      readyAt: sql<Date>`min(${requestStatusHistory.createdAt})`.as("ready_at"),
    })
    .from(requestStatusHistory)
    .where(eq(requestStatusHistory.toStatus, "ready_for_pickup"))
    .groupBy(requestStatusHistory.requestId)
    .as("ready");
  const hours = sql`extract(epoch from ${ready.readyAt} - ${documentRequests.createdAt})::float8 / 3600`;
  const window = (from: SQL, to: SQL) => sql`${ready.readyAt} >= ${from} and ${ready.readyAt} < ${to}`;
  const median = (w: SQL) => sql<number | null>`percentile_cont(0.5) within group (order by ${hours}) filter (where ${w})`.mapWith(Number);
  const total = (w: SQL) => sql<number>`count(*) filter (where ${w})`.mapWith(Number);
  const current = window(at(WEEK_MS), at(0));
  const previous = window(at(2 * WEEK_MS), at(WEEK_MS));

  const [row] = await db
    .select({
      currentMedian: median(current),
      currentCount: total(current),
      previousMedian: median(previous),
      previousCount: total(previous),
    })
    .from(ready)
    .innerJoin(documentRequests, eq(documentRequests.id, ready.requestId));

  return {
    current: { medianHours: row?.currentMedian ?? null, count: row?.currentCount ?? 0 },
    previous: { medianHours: row?.previousMedian ?? null, count: row?.previousCount ?? 0 },
  };
}

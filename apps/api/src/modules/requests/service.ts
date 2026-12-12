import {
  documentRequests,
  documentTypes,
  profiles,
  requestRefCounters,
  requestStatusHistory,
  users,
  type Database,
} from "@abucaynon/db";
import {
  TIMEZONE,
  documentFieldSchema,
  validateDocumentFields,
  type DocumentField,
  type DocumentType,
  type RequestCreateData,
  type RequestDetail,
  type RequestSummary,
} from "@abucaynon/shared";
import { and, asc, desc, eq, lt, or, sql, type SQL } from "drizzle-orm";
import { z } from "zod";

import { decodeCursor, paginate } from "../../lib/cursor";
import { errors } from "../../lib/errors";
import type { CurrentUser } from "../../types";

const fieldsSchema = z.array(documentFieldSchema);

/** A catalog row's field list; a malformed catalog entry counts as "no extra fields". */
function fieldsOf(raw: unknown): DocumentField[] {
  const parsed = fieldsSchema.safeParse(raw);
  return parsed.success ? parsed.data : [];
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

      const defs = fieldsOf(type.requiredFields);
      const problems = validateDocumentFields(defs, input.fields);
      if (Object.keys(problems).length > 0) {
        throw errors.validation({ fields: Object.fromEntries(Object.entries(problems).map(([k, v]) => [`fields.${k}`, v])) });
      }
      // Store numbers as numbers and drop empty optional fields.
      const fields: Record<string, string | number> = {};
      for (const def of defs) {
        const raw = input.fields[def.key];
        if (raw === undefined || raw === "") continue;
        fields[def.key] = def.type === "number" ? Number(raw) : String(raw);
      }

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

/** One of the caller's requests. Someone else's is "not found" (no IDOR hints). */
export async function getMyRequest(db: Database, userId: string, requestId: string): Promise<RequestDetail> {
  if (!/^[0-9a-f-]{36}$/i.test(requestId)) throw errors.notFound();
  const [r] = await db
    .select({
      id: documentRequests.id,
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
    .where(and(eq(documentRequests.id, requestId), eq(documentRequests.userId, userId)));
  if (!r) throw errors.notFound();

  const history = await db
    .select({ status: requestStatusHistory.toStatus, at: requestStatusHistory.createdAt, reason: requestStatusHistory.reason })
    .from(requestStatusHistory)
    .where(eq(requestStatusHistory.requestId, r.id))
    .orderBy(asc(requestStatusHistory.createdAt));

  const fields = z.record(z.string(), z.union([z.string(), z.number()])).safeParse(r.fields);
  return {
    id: r.id,
    referenceNo: r.referenceNo,
    documentCode: r.documentCode,
    purposeCode: r.purposeCode,
    purposeOther: r.purposeCode === "other" && r.purpose ? r.purpose : null,
    fields: fields.success ? fields.data : {},
    status: r.status,
    history: history.map((h) => ({ status: h.status, at: h.at.toISOString(), reason: h.reason })),
    createdAt: r.createdAt.toISOString(),
  };
}

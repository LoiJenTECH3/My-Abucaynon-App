import { bookings, documentRequests, profiles, reports, users, type Database } from "@abucaynon/db";
import {
  STAFF_PERMISSIONS,
  announcementInputSchema,
  bookingActionSchema,
  courtBlockCreateSchema,
  courtMonthQuerySchema,
  pageQuerySchema,
  requestTransitionSchema,
  residentsQuerySchema,
  staffBookingsDayQuerySchema,
  staffRequestsQuerySchema,
  verifyResidentSchema,
  type StaffSummary,
} from "@abucaynon/shared";
import { and, count, eq, inArray, isNull, type SQL } from "drizzle-orm";
import type { PgTable } from "drizzle-orm/pg-core";
import { Router } from "express";
import { z } from "zod";

import { announcementUrgent } from "../../jobs/events";
import { inngest } from "../../jobs/client";
import { requestPushDispatch } from "../../jobs/push";
import { errors } from "../../lib/errors";
import { idempotencyKey } from "../../lib/idempotency";
import type { PhotoStorage } from "../../lib/storage";
import { parse } from "../../lib/validate";
import { currentUser, requireAnyPermission, requirePermission } from "../../middleware/auth";
import { announcementUploadAuth, createAnnouncement, deleteAnnouncement, updateAnnouncement } from "../announcements/manage";
import {
  courtMonth,
  createCourtBlock,
  deleteCourtBlock,
  listBorrowers,
  listPendingBookings,
  processBooking,
  staffCourtDay,
  staffInventoryDay,
} from "../bookings/service";
import { getForStaff, listQueue, processRequest, requestTurnaround } from "../requests/service";
import { getResident, listResidents, verifyResident } from "./residents";

/** Route ids that aren't UUIDs can't exist: answer 404 instead of a database error. */
function routeId(id: unknown): string {
  const parsed = z.uuid().safeParse(id);
  if (!parsed.success) throw errors.notFound();
  return parsed.data;
}

/**
 * Staff area API. Every route needs at least one staff permission, and each
 * piece of data is checked against its own permission key again.
 */
export function staffRoutes(db: Database, storage: PhotoStorage) {
  const router = Router();
  router.use(requireAnyPermission(STAFF_PERMISSIONS));

  /** Queue counts only: no resident PII, so no audit entry is needed. */
  router.get("/summary", async (req, res) => {
    const { permissions } = currentUser(req);
    const can = (key: (typeof permissions)[number]) => permissions.includes(key);
    const total = async (table: PgTable, where: SQL | undefined) => {
      const [row] = await db.select({ n: count() }).from(table).where(where);
      return row?.n ?? 0;
    };

    const [requestsPending, reportsUnassigned, bookingsPending, residentsToVerify] = await Promise.all([
      can("requests.process")
        ? total(documentRequests, inArray(documentRequests.status, ["submitted", "under_review"]))
        : null,
      can("reports.assign") ? total(reports, eq(reports.status, "received")) : null,
      can("bookings.process") ? total(bookings, eq(bookings.status, "pending")) : null,
      can("residents.verify")
        ? db
            .select({ n: count() })
            .from(users)
            .innerJoin(profiles, eq(profiles.userId, users.id))
            .where(and(isNull(users.verifiedAt), isNull(users.deletedAt)))
            .then(([row]) => row?.n ?? 0)
        : null,
    ]);

    const body: StaffSummary = { requestsPending, reportsUnassigned, bookingsPending, residentsToVerify };
    res.json(body);
  });

  /** Aggregates only: no resident PII. */
  router.get("/analytics/turnaround", requirePermission("analytics.view"), async (_req, res) => {
    res.json(await requestTurnaround(db));
  });

  router.get("/residents", requirePermission("residents.view"), async (req, res) => {
    res.json(await listResidents(db, parse(residentsQuerySchema, req.query)));
  });

  router.get("/residents/:id", requirePermission("residents.view"), async (req, res) => {
    res.json(await getResident(db, currentUser(req).id, routeId(req.params.id), req.ip));
  });

  router.post("/residents/:id/verify", requirePermission("residents.verify"), async (req, res) => {
    const input = parse(verifyResidentSchema, req.body);
    const resident = await verifyResident(db, currentUser(req).id, routeId(req.params.id), input, req.ip);
    requestPushDispatch();
    res.json(resident);
  });

  // ── Announcements manager ──
  const manage = requirePermission("announcements.manage");
  const actor = (req: Parameters<typeof currentUser>[0]) => {
    const user = currentUser(req);
    return { id: user.id, canPush: user.permissions.includes("announcements.push"), ip: req.ip };
  };
  /** Urgent push goes out after commit; the job's `broadcast_at` guard makes a repeat harmless. */
  const broadcast = (announcementId: string) =>
    inngest.send(announcementUrgent.create({ announcementId })).catch(() => undefined);

  router.post("/announcements/upload-auth", manage, (_req, res) => {
    res.json(announcementUploadAuth(storage));
  });

  router.post("/announcements", manage, async (req, res) => {
    const key = idempotencyKey(req);
    const result = await createAnnouncement(db, storage, actor(req), parse(announcementInputSchema, req.body), key);
    if (result.broadcast) void broadcast(result.announcement.id);
    res.status(result.created ? 201 : 200).json(result.announcement);
  });

  router.patch("/announcements/:id", manage, async (req, res) => {
    const id = routeId(req.params.id);
    const result = await updateAnnouncement(db, storage, actor(req), id, parse(announcementInputSchema, req.body));
    if (result.broadcast) void broadcast(id);
    res.json(result.announcement);
  });

  router.delete("/announcements/:id", manage, async (req, res) => {
    await deleteAnnouncement(db, storage, actor(req), routeId(req.params.id));
    res.status(204).end();
  });

  // ── Bookings monitoring ──
  router.get("/bookings/court", requirePermission("bookings.process"), async (req, res) => {
    res.json(await staffCourtDay(db, parse(staffBookingsDayQuerySchema, req.query).date));
  });

  /** Calendar markers (full / some hours free), the same counts residents see. */
  router.get("/bookings/court/month", requirePermission("bookings.process"), async (req, res) => {
    res.json(await courtMonth(db, parse(courtMonthQuerySchema, req.query).month));
  });

  router.get("/bookings/inventory", requireAnyPermission(["bookings.process", "inventory.manage"]), async (req, res) => {
    res.json(await staffInventoryDay(db, parse(staffBookingsDayQuerySchema, req.query).date));
  });

  router.get("/bookings/borrowers", requireAnyPermission(["bookings.process", "inventory.manage"]), async (req, res) => {
    const { cursor, limit } = parse(pageQuerySchema, req.query);
    res.json(await listBorrowers(db, cursor, limit));
  });

  // ── Court blocks (Sprint 9): close hours for events or maintenance ──
  router.post("/bookings/court/blocks", requirePermission("bookings.process"), async (req, res) => {
    const key = idempotencyKey(req);
    const user = currentUser(req);
    const result = await createCourtBlock(db, { id: user.id, ip: req.ip }, parse(courtBlockCreateSchema, req.body), key);
    res.status(result.created ? 201 : 200).json({ id: result.id });
  });

  router.delete("/bookings/court/blocks/:id", requirePermission("bookings.process"), async (req, res) => {
    const user = currentUser(req);
    await deleteCourtBlock(db, { id: user.id, ip: req.ip }, routeId(req.params.id));
    res.status(204).end();
  });

  // ── Booking approvals (Sprint 9): the Pending queue and staff decisions ──
  router.get("/bookings/pending", requirePermission("bookings.process"), async (req, res) => {
    const { cursor, limit } = parse(pageQuerySchema, req.query);
    res.json(await listPendingBookings(db, cursor, limit));
  });

  router.post("/bookings/:id/action", requirePermission("bookings.process"), async (req, res) => {
    const user = currentUser(req);
    await processBooking(db, { id: user.id, ip: req.ip }, routeId(req.params.id), parse(bookingActionSchema, req.body));
    requestPushDispatch();
    res.status(204).end();
  });

  // ── Document requests (Sprint 5) ──
  const process = requirePermission("requests.process");
  const staffActor = (req: Parameters<typeof currentUser>[0]) => ({ id: currentUser(req).id, ip: req.ip });

  router.get("/requests", process, async (req, res) => {
    res.json(await listQueue(db, parse(staffRequestsQuerySchema, req.query)));
  });

  router.get("/requests/:id", process, async (req, res) => {
    res.json(await getForStaff(db, storage, staffActor(req), routeId(req.params.id)));
  });

  router.post("/requests/:id/transition", process, async (req, res) => {
    const id = routeId(req.params.id);
    await processRequest(db, staffActor(req), id, parse(requestTransitionSchema, req.body));
    requestPushDispatch();
    res.json(await getForStaff(db, storage, staffActor(req), id));
  });

  return router;
}

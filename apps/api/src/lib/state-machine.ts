import {
  bookingStatusHistory,
  bookings,
  documentRequests,
  reportStatusHistory,
  reports,
  requestStatusHistory,
  type Tx,
} from "@abucaynon/db";
import {
  BOOKING_TRANSITIONS,
  REPORT_TRANSITIONS,
  REQUEST_TRANSITIONS,
  type BookingStatus,
  type ReportStatus,
  type RequestStatus,
} from "@abucaynon/shared";
import { eq } from "drizzle-orm";

import { audit } from "./audit";
import { errors } from "./errors";
import { notify } from "./push";

/** Inbox/push text per new status (i18n keys under notifications.types). */
const REQUEST_NOTICE: Partial<Record<RequestStatus, string>> = {
  under_review: "requestUnderReview",
  needs_info: "requestNeedsInfo",
  ready_for_pickup: "requestReady",
  released: "requestReleased",
  rejected: "requestRejected",
};

/**
 * The only way a request changes status (AGENTS.md). Inside the caller's
 * transaction it locks the row, checks REQUEST_TRANSITIONS, then writes the
 * status, the history row, the audit entry and, when someone other than the
 * owner made the change, the owner's notification. Call `requestPushDispatch()`
 * after the transaction commits.
 *
 * Bookings and reports use transitionBooking() / transitionReport() below.
 */
export async function transition(
  tx: Tx,
  input: { requestId: string; to: RequestStatus; actorId: string; reason?: string | null; ip?: string | null },
) {
  const [row] = await tx
    .select({ id: documentRequests.id, status: documentRequests.status, userId: documentRequests.userId, ref: documentRequests.referenceNo })
    .from(documentRequests)
    .where(eq(documentRequests.id, input.requestId))
    .for("update");
  if (!row) throw errors.notFound();
  if (!REQUEST_TRANSITIONS[row.status].includes(input.to)) throw errors.conflict("errors.invalidTransition");

  const reason = input.reason ?? null;
  await tx.update(documentRequests).set({ status: input.to, updatedAt: new Date() }).where(eq(documentRequests.id, row.id));
  await tx.insert(requestStatusHistory).values({
    requestId: row.id,
    fromStatus: row.status,
    toStatus: input.to,
    actorId: input.actorId,
    reason,
  });
  await audit(tx, {
    actorId: input.actorId,
    action: `request.${input.to}`,
    entityType: "request",
    entityId: row.id,
    before: { status: row.status },
    after: { status: input.to, reason },
    ip: input.ip,
  });

  const notice = REQUEST_NOTICE[input.to];
  if (notice && input.actorId !== row.userId) {
    await notify(tx, [row.userId], {
      type: `request_${input.to}`,
      entityType: "request",
      entityId: row.id,
      titleKey: `notifications.types.${notice}.title`,
      bodyKey: `notifications.types.${notice}.body`,
      params: reason ? { ref: row.ref, reason } : { ref: row.ref },
      url: `/services/requests/${row.id}`,
    });
  }
  return { from: row.status, to: input.to, userId: row.userId };
}

/** Inbox/push text per new booking status (i18n keys under notifications.types). */
const BOOKING_NOTICE: Partial<Record<BookingStatus, string>> = {
  approved: "bookingApproved",
  rejected: "bookingRejected",
};

/**
 * The only way staff change a booking's status. Same contract as transition():
 * locks the row, checks BOOKING_TRANSITIONS and `check` (extra rules, e.g. approve
 * only paid), then writes the status, history, audit and the owner's notification.
 * The rejection reason is kept on the booking so the resident sees it.
 */
export async function transitionBooking(
  tx: Tx,
  input: {
    bookingId: string;
    to: BookingStatus;
    actorId: string;
    reason?: string | null;
    ip?: string | null;
    check?: (row: { status: BookingStatus; paidAt: Date | null; kind: "court" | "equipment" }) => void;
  },
) {
  const [row] = await tx
    .select({ id: bookings.id, status: bookings.status, userId: bookings.userId, kind: bookings.kind, paidAt: bookings.paidAt })
    .from(bookings)
    .where(eq(bookings.id, input.bookingId))
    .for("update");
  if (!row) throw errors.notFound();
  if (!BOOKING_TRANSITIONS[row.status].includes(input.to)) throw errors.conflict("errors.bookingChanged");
  input.check?.(row);

  const reason = input.reason ?? null;
  await tx
    .update(bookings)
    .set({ status: input.to, updatedAt: new Date(), ...(input.to === "rejected" ? { reason } : {}) })
    .where(eq(bookings.id, row.id));
  await tx.insert(bookingStatusHistory).values({ bookingId: row.id, fromStatus: row.status, toStatus: input.to, actorId: input.actorId, reason });
  await audit(tx, {
    actorId: input.actorId,
    action: `booking.${input.to}`,
    entityType: "booking",
    entityId: row.id,
    before: { status: row.status },
    after: { status: input.to, reason },
    ip: input.ip,
  });

  const notice = BOOKING_NOTICE[input.to];
  // A deleted account keeps its bookings without a user: nobody to tell.
  if (notice && row.userId && input.actorId !== row.userId) {
    await notify(tx, [row.userId], {
      type: `booking_${input.to}`,
      entityType: "booking",
      entityId: row.id,
      titleKey: `notifications.types.${notice}.title`,
      bodyKey: `notifications.types.${notice}.body`,
      params: reason ? { kind: row.kind, reason } : { kind: row.kind },
      url: `/bookings/${row.id}`,
    });
  }
  return { from: row.status, to: input.to, userId: row.userId };
}

/** Inbox/push text for the reporter per new report status (i18n keys under notifications.types). */
const REPORT_NOTICE: Record<ReportStatus, string | null> = {
  received: null,
  assigned: "reportAssigned",
  in_progress: "reportUpdated",
  resolved: "reportResolved",
  closed: "reportClosed",
};

/**
 * The only way a report changes status. Same contract as transition(): locks the
 * row, checks REPORT_TRANSITIONS and `check`, then writes the status (and the
 * assignee on assign), the history row with the public remark, the audit entry,
 * and notifies the reporter and, on assign, the new assignee.
 */
export async function transitionReport(
  tx: Tx,
  input: {
    reportId: string;
    to: ReportStatus;
    actorId: string;
    remark?: string | null;
    assignedTo?: string;
    ip?: string | null;
    check?: (row: { status: ReportStatus; assignedTo: string | null }) => void;
  },
) {
  const [row] = await tx
    .select({ id: reports.id, status: reports.status, userId: reports.userId, assignedTo: reports.assignedTo })
    .from(reports)
    .where(eq(reports.id, input.reportId))
    .for("update");
  if (!row) throw errors.notFound();
  if (!REPORT_TRANSITIONS[row.status].includes(input.to)) throw errors.conflict("errors.invalidTransition");
  input.check?.(row);

  const remark = input.remark ?? null;
  const assignedTo = input.assignedTo ?? row.assignedTo;
  await tx.update(reports).set({ status: input.to, assignedTo, updatedAt: new Date() }).where(eq(reports.id, row.id));
  await tx.insert(reportStatusHistory).values({ reportId: row.id, fromStatus: row.status, toStatus: input.to, actorId: input.actorId, reason: remark });
  await audit(tx, {
    actorId: input.actorId,
    action: `report.${input.to}`,
    entityType: "report",
    entityId: row.id,
    before: { status: row.status, assignedTo: row.assignedTo },
    after: { status: input.to, assignedTo, remark },
    ip: input.ip,
  });

  const notice = REPORT_NOTICE[input.to];
  // A reassign (assigned → assigned) is internal: the reporter already knows it is assigned.
  if (notice && row.status !== input.to && input.actorId !== row.userId) {
    await notify(tx, [row.userId], {
      type: `report_${input.to}`,
      entityType: "report",
      entityId: row.id,
      titleKey: `notifications.types.${notice}.title`,
      bodyKey: `notifications.types.${notice}.body`,
      params: remark ? { reason: remark } : {},
      url: `/services/reports/${row.id}`,
    });
  }
  if (input.to === "assigned" && assignedTo && assignedTo !== row.assignedTo && assignedTo !== input.actorId) {
    await notify(tx, [assignedTo], {
      type: "report_assigned_to_you",
      entityType: "report",
      entityId: row.id,
      titleKey: "notifications.types.reportAssignedToYou.title",
      bodyKey: "notifications.types.reportAssignedToYou.body",
      params: {},
      url: `/requests/report/${row.id}`,
    });
  }
  return { from: row.status, to: input.to, userId: row.userId };
}

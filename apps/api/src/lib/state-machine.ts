import { bookingStatusHistory, bookings, documentRequests, requestStatusHistory, type Tx } from "@abucaynon/db";
import { BOOKING_TRANSITIONS, REQUEST_TRANSITIONS, type BookingStatus, type RequestStatus } from "@abucaynon/shared";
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
 * Bookings use transitionBooking() below. shortcut: reports get their own entry
 * here when their staff side is built (Sprint 7).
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

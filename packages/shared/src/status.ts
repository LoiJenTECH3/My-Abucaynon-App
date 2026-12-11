/**
 * Status enums and allowed transitions (SPEC §3). The API's transition() helper
 * validates every status change against these tables; the app only reads them
 * (for example, to style a status badge).
 */

export const REQUEST_STATUSES = [
  "submitted",
  "under_review",
  "needs_info",
  "ready_for_pickup",
  "released",
  "rejected",
] as const;
export type RequestStatus = (typeof REQUEST_STATUSES)[number];

export const REPORT_STATUSES = ["received", "assigned", "in_progress", "resolved", "closed"] as const;
export type ReportStatus = (typeof REPORT_STATUSES)[number];

/** `blocked` rows are staff blocks stored in the same table (IMPLEMENTATION_PLAN Sprint 8). */
export const BOOKING_STATUSES = [
  "pending",
  "approved",
  "in_use",
  "picked_up",
  "completed",
  "returned",
  "rejected",
  "cancelled",
  "expired",
  "blocked",
] as const;
export type BookingStatus = (typeof BOOKING_STATUSES)[number];

/*
 * Reservation → Booked (resident view of a booking):
 *   pending, unpaid  → "Reserved": slot held; pay at the hall within 48h or it expires.
 *   pending, paid    → "Paid": staff confirmed payment at the hall; waiting for approval.
 *   approved (+ later) → "Booked".
 * Payment is a timestamp on the booking (paid_at), not a status, so the court
 * exclusion constraint and the transition table stay as they are. Staff may approve
 * only a paid booking. No amounts are stored (SPEC: no fee fields).
 */
export const BOOKING_DISPLAY_STATUSES = [...BOOKING_STATUSES, "paid"] as const;
export type BookingDisplayStatus = (typeof BOOKING_DISPLAY_STATUSES)[number];

export function bookingDisplayStatus(status: BookingStatus, paid: boolean): BookingDisplayStatus {
  return status === "pending" && paid ? "paid" : status;
}

/** The two lists on Book Facilities. */
export const BOOKING_GROUPS = ["reservations", "booked"] as const;
export type BookingGroup = (typeof BOOKING_GROUPS)[number];
export const RESERVATION_STATUSES: readonly BookingStatus[] = ["pending", "rejected", "cancelled", "expired"];
export const BOOKED_STATUSES: readonly BookingStatus[] = ["approved", "in_use", "picked_up", "completed", "returned"];

export const LOST_FOUND_STATUSES = ["open", "claimed", "returned", "archived"] as const;
export type LostFoundStatus = (typeof LOST_FOUND_STATUSES)[number];

export const CLAIM_STATUSES = ["pending", "approved", "rejected"] as const;
export type ClaimStatus = (typeof CLAIM_STATUSES)[number];

type Transitions<S extends string> = Readonly<Record<S, readonly S[]>>;

export const REQUEST_TRANSITIONS: Transitions<RequestStatus> = {
  submitted: ["under_review"],
  under_review: ["needs_info", "ready_for_pickup", "rejected"],
  needs_info: ["under_review"],
  ready_for_pickup: ["released"],
  released: [],
  rejected: [],
};

export const REPORT_TRANSITIONS: Transitions<ReportStatus> = {
  // Staff can close any open report as invalid or a duplicate (with a reason).
  received: ["assigned", "closed"],
  assigned: ["assigned", "in_progress", "closed"],
  in_progress: ["resolved", "closed"],
  resolved: ["closed"],
  closed: [],
};

export const BOOKING_TRANSITIONS: Transitions<BookingStatus> = {
  pending: ["approved", "rejected", "cancelled", "expired"],
  approved: ["in_use", "picked_up", "cancelled"],
  in_use: ["completed"],
  picked_up: ["returned"],
  completed: [],
  returned: [],
  rejected: [],
  cancelled: [],
  expired: [],
  blocked: [],
};

export const LOST_FOUND_TRANSITIONS: Transitions<LostFoundStatus> = {
  open: ["claimed", "archived"],
  claimed: ["returned", "open"],
  returned: ["archived"],
  archived: [],
};

export const CLAIM_TRANSITIONS: Transitions<ClaimStatus> = {
  pending: ["approved", "rejected"],
  approved: [],
  rejected: [],
};

export function canTransition<S extends string>(table: Transitions<S>, from: S, to: S): boolean {
  return table[from].includes(to);
}

/** Statuses that count as "still open" on the resident's My Active Items list. */
export const ACTIVE_REQUEST_STATUSES: readonly RequestStatus[] = [
  "submitted",
  "under_review",
  "needs_info",
  "ready_for_pickup",
];
export const ACTIVE_REPORT_STATUSES: readonly ReportStatus[] = [
  "received",
  "assigned",
  "in_progress",
  "resolved",
];
export const ACTIVE_BOOKING_STATUSES: readonly BookingStatus[] = [
  "pending",
  "approved",
  "in_use",
  "picked_up",
];

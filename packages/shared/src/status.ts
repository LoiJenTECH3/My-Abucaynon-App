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

import { z } from "zod";

import { BOOKING_TERMS_VERSION } from "../constants";
import { BOOKING_GROUPS, BOOKING_STATUSES } from "../status";
import { isoDateTime, pageQuerySchema, pageSchema } from "./common";
import { EQUIPMENT_CODES } from "./content";

/*
 * Bookings (SPEC §3D). Residents can send a reservation any time; it starts as
 * Pending (holding the slot or the items). The resident pays at the hall within
 * 48h (staff mark it paid) or it expires; staff then approve it and it shows as
 * Booked. Equipment is picked up and returned at the hall.
 */

/**
 * Defaults for the admin-editable `settings` rows (booking.* / court.hours).
 * The API reads the settings table and falls back to these.
 */
export const BOOKING_RULES = {
  courtOpenHour: 7,
  /** Hours past 24 run into the next day: 25 = 1:00 AM, so the last slot is 12:00 – 1:00 AM. */
  courtCloseHour: 25,
  minDaysAhead: 1,
  maxDaysAhead: 60,
  maxActiveCourt: 2,
  maxActiveEquipment: 1,
  /** Residents can cancel up to this many hours before the start. */
  cancelHoursBefore: 24,
  /** Pending bookings expire after this many hours without a staff decision. */
  holdHours: 48,
  /** Longest equipment rental, in whole days. */
  maxEquipmentDays: 7,
  purposeMax: 120,
} as const;

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const dateString = z.string().regex(DATE, "validation.date");
/** The resident agreed to the current Booking and Rental Terms. */
const termsVersion = z.literal(BOOKING_TERMS_VERSION, "validation.bookingTerms");

const purpose = z
  .string()
  .trim()
  .max(BOOKING_RULES.purposeMax, "validation.tooLong")
  .optional()
  .transform((v) => (v ? v : undefined));

// ── Court ──────────────────────────────────────────────────────────────

export const COURT_SLOT_STATES = ["available", "taken", "blocked", "yours", "closed"] as const;
export type CourtSlotState = (typeof COURT_SLOT_STATES)[number];

export const courtAvailabilityQuerySchema = z.object({ date: dateString });

export const courtSlotSchema = z.object({
  /** Start hour in Manila time (7 = 7:00 AM … 24 = 12:00 midnight; past 23 is the next calendar day). */
  hour: z.number().int(),
  startsAt: isoDateTime,
  endsAt: isoDateTime,
  state: z.enum(COURT_SLOT_STATES),
});
export type CourtSlot = z.infer<typeof courtSlotSchema>;

export const courtAvailabilitySchema = z.object({
  date: z.string(),
  /** False when the date is outside the booking window (too soon or too far ahead). */
  bookable: z.boolean(),
  minDate: z.string(),
  maxDate: z.string(),
  slots: z.array(courtSlotSchema),
});
export type CourtAvailability = z.infer<typeof courtAvailabilitySchema>;

/** Calendar markers for one month ("YYYY-MM"). */
export const courtMonthQuerySchema = z.object({ month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, "validation.date") });

/** "full": every open hour is held; "partial": some hours are held, some are still free. */
export const COURT_DAY_STATES = ["partial", "full"] as const;
export type CourtDayState = (typeof COURT_DAY_STATES)[number];

export const courtMonthSchema = z.object({
  month: z.string(),
  /** Only days with at least one held hour are listed. */
  days: z.array(z.object({ date: z.string(), state: z.enum(COURT_DAY_STATES) })),
});
export type CourtMonth = z.infer<typeof courtMonthSchema>;

/** One or more consecutive 1-hour slots on one day. */
export const courtBookingCreateSchema = z
  .object({
    date: dateString,
    startHour: z.number().int().min(BOOKING_RULES.courtOpenHour).max(BOOKING_RULES.courtCloseHour - 1),
    hours: z.number().int().min(1).max(BOOKING_RULES.courtCloseHour - BOOKING_RULES.courtOpenHour),
    purpose,
    termsVersion,
  })
  .refine((v) => v.startHour + v.hours <= BOOKING_RULES.courtCloseHour, {
    path: ["hours"],
    message: "validation.bookingHours",
  });
export type CourtBookingCreateInput = z.input<typeof courtBookingCreateSchema>;
export type CourtBookingCreateData = z.output<typeof courtBookingCreateSchema>;

// ── Equipment ──────────────────────────────────────────────────────────

export const equipmentAvailabilityQuerySchema = z.object({ from: dateString, to: dateString });

export const equipmentItemSchema = z.object({
  code: z.enum(EQUIPMENT_CODES),
  totalOwned: z.number().int(),
  /** Free for the whole requested range (total minus active bookings that overlap). */
  available: z.number().int(),
});
export type EquipmentItem = z.infer<typeof equipmentItemSchema>;

export const equipmentAvailabilitySchema = z.object({
  from: z.string(),
  to: z.string(),
  bookable: z.boolean(),
  minDate: z.string(),
  maxDate: z.string(),
  items: z.array(equipmentItemSchema),
});
export type EquipmentAvailability = z.infer<typeof equipmentAvailabilitySchema>;

export const bookingLineSchema = z.object({
  itemCode: z.enum(EQUIPMENT_CODES),
  qty: z.number().int().min(1, "validation.bookingQty").max(1000, "validation.bookingQty"),
});
export type BookingLine = z.infer<typeof bookingLineSchema>;

/** Whole days from `startDate` to `endDate` (both included). */
export const equipmentBookingCreateSchema = z
  .object({
    startDate: dateString,
    endDate: dateString,
    lines: z
      .array(bookingLineSchema)
      .min(1, "validation.bookingNoItems")
      .refine((lines) => new Set(lines.map((l) => l.itemCode)).size === lines.length, "validation.invalid"),
    purpose,
    termsVersion,
  })
  .refine((v) => v.endDate >= v.startDate, { path: ["endDate"], message: "validation.bookingRange" });
export type EquipmentBookingCreateInput = z.input<typeof equipmentBookingCreateSchema>;
export type EquipmentBookingCreateData = z.output<typeof equipmentBookingCreateSchema>;

// ── Bookings (both kinds) ──────────────────────────────────────────────

export const bookingSummarySchema = z.object({
  id: z.uuid(),
  kind: z.enum(["court", "equipment"]),
  status: z.enum(BOOKING_STATUSES),
  startsAt: isoDateTime,
  endsAt: isoDateTime,
  lines: z.array(bookingLineSchema),
  /** Staff confirmed payment at the hall. */
  paid: z.boolean(),
  createdAt: isoDateTime,
});
export type BookingSummary = z.infer<typeof bookingSummarySchema>;
export const bookingsPageSchema = pageSchema(bookingSummarySchema);

/** "My bookings" is split: Reservations (not yet approved, or closed before) and Booked. */
export const bookingsListQuerySchema = pageQuerySchema.extend({ group: z.enum(BOOKING_GROUPS).default("reservations") });

export const bookingDetailSchema = bookingSummarySchema.extend({
  purpose: z.string().nullable(),
  /** Staff's reason for a rejection. */
  reason: z.string().nullable(),
  /** When an unpaid reservation stops holding its slot (48h after it was sent). */
  holdExpiresAt: isoDateTime.nullable(),
  /** When staff confirmed payment at the hall. */
  paidAt: isoDateTime.nullable(),
  /** True while the resident may still cancel in the app (unpaid reservation, ≥ 24h before the start).
   *  Paid reservations and bookings are cancelled at the hall, where the payment is settled. */
  canCancel: z.boolean(),
  /** Latest time the resident may cancel. */
  cancelBy: isoDateTime,
});
export type BookingDetail = z.infer<typeof bookingDetailSchema>;

// ── Staff monitoring (view only; processing comes in Sprint 9) ─────────

export const staffBookingsDayQuerySchema = z.object({ date: dateString });

/** A booking as staff see it. A court block has no resident and its label in `reason`. */
export const staffBookingSchema = bookingSummarySchema.extend({
  /** null for a staff block or a deleted account. */
  residentName: z.string().nullable(),
  purpose: z.string().nullable(),
  reason: z.string().nullable(),
});
export type StaffBooking = z.infer<typeof staffBookingSchema>;

/** Court bookings and blocks touching one day's open hours, earliest first. */
export const staffCourtDaySchema = z.object({ date: z.string(), bookings: z.array(staffBookingSchema) });
export type StaffCourtDay = z.infer<typeof staffCourtDaySchema>;

/** One item on one day: held for Pending/Booked rentals, out (picked up), and what is left. */
export const staffInventoryItemSchema = z.object({
  code: z.enum(EQUIPMENT_CODES),
  totalOwned: z.number().int().nonnegative(),
  reserved: z.number().int().nonnegative(),
  out: z.number().int().nonnegative(),
  available: z.number().int().nonnegative(),
});
export type StaffInventoryItem = z.infer<typeof staffInventoryItemSchema>;

export const staffInventoryDaySchema = z.object({
  date: z.string(),
  items: z.array(staffInventoryItemSchema),
  /** Rentals holding equipment that day, earliest first. */
  rentals: z.array(staffBookingSchema),
});
export type StaffInventoryDay = z.infer<typeof staffInventoryDaySchema>;

/** Everyone holding or reserving equipment now (Reserved, Paid, Booked, Picked Up), earliest pickup first. */
export const staffBorrowerSchema = staffBookingSchema.extend({
  /** Opens the resident's record; null for a deleted account. */
  userId: z.uuid().nullable(),
  purokName: z.string().nullable(),
});
export type StaffBorrower = z.infer<typeof staffBorrowerSchema>;
export const staffBorrowersPageSchema = pageSchema(staffBorrowerSchema);

/** Reservations waiting on staff (Pending, paid or not): the approvals queue, soonest first. */
export const staffPendingBookingsPageSchema = staffBorrowersPageSchema;

/**
 * Staff decisions on a Pending booking (bookings.process): confirm it was paid at
 * the hall, approve it (paid only) so it shows as Booked, or reject it with a reason.
 */
/** Staff decisions: payment and approval, then the rental handover (pick_up → return). */
export const BOOKING_ACTIONS = ["mark_paid", "approve", "reject", "pick_up", "return"] as const;
export type BookingAction = (typeof BOOKING_ACTIONS)[number];

export const bookingActionSchema = z
  .object({
    action: z.enum(BOOKING_ACTIONS),
    reason: z
      .string()
      .trim()
      .max(300, "validation.tooLong")
      .optional()
      .transform((v) => (v ? v : undefined)),
  })
  .refine((v) => v.action !== "reject" || Boolean(v.reason), { path: ["reason"], message: "validation.required" });
export type BookingActionInput = z.input<typeof bookingActionSchema>;
export type BookingActionData = z.output<typeof bookingActionSchema>;

// ── Court blocks (staff: events, maintenance) ──────────────────────────

export const COURT_BLOCK_REASON_MAX = 120;

/**
 * Staff close the court for some hours of one day (or the whole day) with a
 * label residents see as "Not available". Stored as a `blocked` court booking,
 * so the same exclusion constraint keeps it from overlapping any booking.
 */
export const courtBlockCreateSchema = z
  .object({
    date: dateString,
    startHour: z.number().int().min(BOOKING_RULES.courtOpenHour).max(BOOKING_RULES.courtCloseHour - 1),
    hours: z.number().int().min(1).max(BOOKING_RULES.courtCloseHour - BOOKING_RULES.courtOpenHour),
    reason: z.string().trim().min(1, "validation.required").max(COURT_BLOCK_REASON_MAX, "validation.tooLong"),
  })
  .refine((v) => v.startHour + v.hours <= BOOKING_RULES.courtCloseHour, {
    path: ["hours"],
    message: "validation.bookingHours",
  });
export type CourtBlockCreateInput = z.input<typeof courtBlockCreateSchema>;
export type CourtBlockCreateData = z.output<typeof courtBlockCreateSchema>;

/** One stretch of a court day: free hours, or the hours one booking or block holds. */
export type CourtSegment<B> = { startsAt: string; endsAt: string; hours: number; booking: B | null };

/**
 * Splits one court day (Asia/Manila, `YYYY-MM-DD`) into 1-hour slots from the
 * open to the close hour and merges neighbours: consecutive free hours become one
 * free stretch, and each booking or block becomes one stretch over its hours.
 */
export function courtDaySegments<B extends { id: string; startsAt: string; endsAt: string }>(
  date: string,
  bookings: B[],
  openHour: number = BOOKING_RULES.courtOpenHour,
  closeHour: number = BOOKING_RULES.courtCloseHour,
): CourtSegment<B>[] {
  const HOUR = 3_600_000;
  const midnight = Date.parse(`${date}T00:00:00+08:00`);
  const segments: CourtSegment<B>[] = [];
  for (let h = openHour; h < closeHour; h++) {
    const start = midnight + h * HOUR;
    const booking = bookings.find((b) => Date.parse(b.startsAt) <= start && start < Date.parse(b.endsAt)) ?? null;
    const last = segments.at(-1);
    if (last && (last.booking?.id ?? null) === (booking?.id ?? null)) {
      last.endsAt = new Date(start + HOUR).toISOString();
      last.hours += 1;
    } else {
      segments.push({ startsAt: new Date(start).toISOString(), endsAt: new Date(start + HOUR).toISOString(), hours: 1, booking });
    }
  }
  return segments;
}

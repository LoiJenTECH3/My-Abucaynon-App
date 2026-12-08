import { z } from "zod";

import { BOOKING_STATUSES } from "../status";
import { isoDateTime, pageSchema } from "./common";
import { EQUIPMENT_CODES } from "./content";

/*
 * Bookings (SPEC §3D). Residents can send a booking any time; it starts as
 * Pending (holding the slot or the items) until staff approve it, and expires
 * after 48h if nobody acts. Equipment is picked up and returned at the hall.
 */

/**
 * Defaults for the admin-editable `settings` rows (booking.* / court.hours).
 * The API reads the settings table and falls back to these.
 */
export const BOOKING_RULES = {
  courtOpenHour: 6,
  courtCloseHour: 22,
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
  /** Start hour in Manila time (6 = 6:00 AM … 21 = 9:00 PM). */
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

/** One or more consecutive 1-hour slots on one day. */
export const courtBookingCreateSchema = z
  .object({
    date: dateString,
    startHour: z.number().int().min(BOOKING_RULES.courtOpenHour).max(BOOKING_RULES.courtCloseHour - 1),
    hours: z.number().int().min(1).max(BOOKING_RULES.courtCloseHour - BOOKING_RULES.courtOpenHour),
    purpose,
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
  createdAt: isoDateTime,
});
export type BookingSummary = z.infer<typeof bookingSummarySchema>;
export const bookingsPageSchema = pageSchema(bookingSummarySchema);

export const bookingDetailSchema = bookingSummarySchema.extend({
  purpose: z.string().nullable(),
  /** Staff's reason for a rejection. */
  reason: z.string().nullable(),
  /** When a Pending booking stops holding its slot (48h after it was sent). */
  holdExpiresAt: isoDateTime.nullable(),
  /** True while the resident may still cancel (Pending/Approved, ≥ 24h before the start). */
  canCancel: z.boolean(),
  /** Latest time the resident may cancel. */
  cancelBy: isoDateTime,
});
export type BookingDetail = z.infer<typeof bookingDetailSchema>;

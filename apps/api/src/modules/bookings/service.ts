import { bookingLines, bookings, inventoryItems, notifications, profiles, puroks, settings, users, type Database, type Tx } from "@abucaynon/db";
import {
  BOOKED_STATUSES,
  BOOKING_RULES,
  EQUIPMENT_CODES,
  RESERVATION_STATUSES,
  TIMEZONE,
  type BookingDetail,
  type BookingGroup,
  type BookingStatus,
  type BookingSummary,
  type CourtAvailability,
  type CourtBookingCreateData,
  type CourtDayState,
  type CourtMonth,
  type CourtSlot,
  type EquipmentAvailability,
  type EquipmentBookingCreateData,
  type EquipmentCode,
  type StaffBooking,
  type StaffBorrower,
  type StaffCourtDay,
  type StaffInventoryDay,
  type BookingActionData,
  type CourtBlockCreateData,
} from "@abucaynon/shared";
import { and, asc, desc, eq, gt, inArray, isNull, like, lt, or, sql, type SQL } from "drizzle-orm";

import { decodeCursor, paginate } from "../../lib/cursor";
import { audit } from "../../lib/audit";
import { errors } from "../../lib/errors";
import { notify } from "../../lib/push";
import { transitionBooking } from "../../lib/state-machine";
import type { CurrentUser } from "../../types";
import { fullName } from "../staff/residents";

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

/** Statuses that hold a court slot (the exclusion constraint uses the same list plus `blocked`). */
const COURT_HOLDING: BookingStatus[] = ["pending", "approved", "in_use"];
/** Statuses that hold equipment. */
const EQUIPMENT_HOLDING: BookingStatus[] = ["pending", "approved", "picked_up"];

// ── Dates (Asia/Manila calendar days) ─────────────────────────────────

/** "YYYY-MM-DD" for `now` in Manila. */
export function manilaToday(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TIMEZONE, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

/** Calendar arithmetic on "YYYY-MM-DD" strings. */
export function addDays(date: string, days: number): string {
  return new Date(Date.parse(`${date}T00:00:00Z`) + days * DAY).toISOString().slice(0, 10);
}

function isRealDate(date: string): boolean {
  const ms = Date.parse(`${date}T00:00:00Z`);
  return Number.isFinite(ms) && new Date(ms).toISOString().slice(0, 10) === date;
}

/** The instant `hour`:00 on a Manila calendar day (Manila has no DST: always +08:00). */
/** `hour` may pass 23: 24 is the next midnight, 25 is 1:00 AM the next day. */
function manilaAt(date: string, hour = 0): Date {
  return new Date(Date.parse(`${date}T00:00:00+08:00`) + hour * 3_600_000);
}

function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY);
}

// ── Settings ──────────────────────────────────────────────────────────

export type BookingRules = {
  minDaysAhead: number;
  maxDaysAhead: number;
  maxActiveCourt: number;
  maxActiveEquipment: number;
  courtOpenHour: number;
  courtCloseHour: number;
};

function intSetting(value: unknown, fallback: number): number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0 ? value : fallback;
}

function hourSetting(value: unknown, fallback: number): number {
  if (typeof value !== "string" || !/^\d{2}:00$/.test(value)) return fallback;
  const hour = Number(value.slice(0, 2));
  return hour >= 0 && hour <= 24 ? hour : fallback;
}

/** Booking limits from the admin-editable `settings` table, with BOOKING_RULES as defaults. */
export async function loadRules(db: Database | Tx): Promise<BookingRules> {
  const rows = await db.select({ key: settings.key, value: settings.value }).from(settings).where(
    or(like(settings.key, "booking.%"), eq(settings.key, "court.hours")),
  );
  const get = (key: string) => rows.find((r) => r.key === key)?.value;
  const hours = get("court.hours") as { open?: unknown; close?: unknown } | undefined;
  const open = hourSetting(hours?.open, BOOKING_RULES.courtOpenHour);
  const closeSetting = hourSetting(hours?.close, BOOKING_RULES.courtCloseHour);
  // A close at or before the open hour ("01:00" after "07:00") means past midnight.
  const close = closeSetting <= open ? closeSetting + 24 : closeSetting;
  return {
    minDaysAhead: intSetting(get("booking.min_days_ahead"), BOOKING_RULES.minDaysAhead),
    maxDaysAhead: intSetting(get("booking.max_days_ahead"), BOOKING_RULES.maxDaysAhead),
    maxActiveCourt: intSetting(get("booking.max_active_court"), BOOKING_RULES.maxActiveCourt),
    maxActiveEquipment: intSetting(get("booking.max_active_equipment"), BOOKING_RULES.maxActiveEquipment),
    courtOpenHour: open < close ? open : BOOKING_RULES.courtOpenHour,
    courtCloseHour: open < close ? close : BOOKING_RULES.courtCloseHour,
  };
}

function bookingWindow(rules: BookingRules, now = new Date()) {
  const today = manilaToday(now);
  return { minDate: addDays(today, rules.minDaysAhead), maxDate: addDays(today, rules.maxDaysAhead) };
}

function inWindow(date: string, window: { minDate: string; maxDate: string }) {
  return date >= window.minDate && date <= window.maxDate;
}

// ── Court ─────────────────────────────────────────────────────────────

/** The day's hourly slots with who holds each (only "yours" says it is the caller's). */
export async function courtAvailability(db: Database, userId: string, date: string): Promise<CourtAvailability> {
  if (!isRealDate(date)) throw errors.validation({ fields: { date: "validation.date" } });
  const rules = await loadRules(db);
  const window = bookingWindow(rules);
  const bookable = inWindow(date, window);
  const dayStart = manilaAt(date, rules.courtOpenHour);
  const dayEnd = manilaAt(date, rules.courtCloseHour);

  const rows = await db
    .select({ userId: bookings.userId, status: bookings.status, startsAt: bookings.startsAt, endsAt: bookings.endsAt })
    .from(bookings)
    .where(
      and(
        eq(bookings.kind, "court"),
        inArray(bookings.status, [...COURT_HOLDING, "blocked"]),
        lt(bookings.startsAt, dayEnd),
        gt(bookings.endsAt, dayStart),
      ),
    );

  const slots: CourtSlot[] = [];
  for (let hour = rules.courtOpenHour; hour < rules.courtCloseHour; hour++) {
    const startsAt = manilaAt(date, hour);
    const endsAt = new Date(startsAt.getTime() + HOUR);
    const hit = rows.find((r) => r.startsAt < endsAt && r.endsAt > startsAt);
    const state: CourtSlot["state"] = hit
      ? hit.status === "blocked"
        ? "blocked"
        : hit.userId === userId
          ? "yours"
          : "taken"
      : bookable
        ? "available"
        : "closed";
    slots.push({ hour, startsAt: startsAt.toISOString(), endsAt: endsAt.toISOString(), state });
  }
  return { date, bookable, ...window, slots };
}

/**
 * Calendar markers for a month: which days are fully held and which still have
 * free hours. Counts every resident's Pending/Booked hours and staff blocks; it
 * never says who holds them.
 */
export async function courtMonth(db: Database, month: string): Promise<CourtMonth> {
  const first = `${month}-01`;
  if (!isRealDate(first)) throw errors.validation({ fields: { month: "validation.date" } });
  const rules = await loadRules(db);
  const [y, m] = month.split("-").map(Number) as [number, number];
  const dayCount = new Date(Date.UTC(y, m, 0)).getUTCDate();
  // From the first day's opening to the last day's closing (which can be after midnight).
  const monthStart = manilaAt(first, rules.courtOpenHour);
  const monthEnd = manilaAt(addDays(first, dayCount - 1), rules.courtCloseHour);

  const rows = await db
    .select({ startsAt: bookings.startsAt, endsAt: bookings.endsAt })
    .from(bookings)
    .where(
      and(
        eq(bookings.kind, "court"),
        inArray(bookings.status, [...COURT_HOLDING, "blocked"]),
        lt(bookings.startsAt, monthEnd),
        gt(bookings.endsAt, monthStart),
      ),
    );

  const openHours = rules.courtCloseHour - rules.courtOpenHour;
  const days: { date: string; state: CourtDayState }[] = [];
  for (let i = 0; i < dayCount; i++) {
    const date = addDays(first, i);
    let held = 0;
    for (let hour = rules.courtOpenHour; hour < rules.courtCloseHour; hour++) {
      const startsAt = manilaAt(date, hour);
      const endsAt = new Date(startsAt.getTime() + HOUR);
      if (rows.some((r) => r.startsAt < endsAt && r.endsAt > startsAt)) held++;
    }
    if (held > 0) days.push({ date, state: held >= openHours ? "full" : "partial" });
  }
  return { month, days };
}

function isExclusionViolation(err: unknown): boolean {
  const pg = (err as { code?: string; cause?: { code?: string } } | null) ?? {};
  return (pg.code ?? pg.cause?.code) === "23P01";
}

async function lockUserAndFind(tx: Tx, userId: string, idempotencyKey: string) {
  await tx.select({ id: users.id }).from(users).where(eq(users.id, userId)).for("update");
  const [existing] = await tx
    .select({ id: bookings.id })
    .from(bookings)
    .where(and(eq(bookings.userId, userId), eq(bookings.idempotencyKey, idempotencyKey)));
  return existing?.id ?? null;
}

async function countActive(tx: Tx, userId: string, kind: "court" | "equipment") {
  const [row] = await tx
    .select({ n: sql<number>`count(*)::int` })
    .from(bookings)
    .where(
      and(
        eq(bookings.userId, userId),
        eq(bookings.kind, kind),
        inArray(bookings.status, kind === "court" ? COURT_HOLDING : EQUIPMENT_HOLDING),
        gt(bookings.endsAt, new Date()),
      ),
    );
  return row?.n ?? 0;
}

/**
 * Books one or more consecutive court hours. The slot is held as Pending until
 * staff decide. Overlaps are refused by the exclusion constraint (SQLSTATE
 * 23P01 → BOOKING_CONFLICT), so two residents can never get the same hour.
 */
export async function createCourtBooking(
  db: Database,
  user: CurrentUser,
  input: CourtBookingCreateData,
  idempotencyKey: string,
): Promise<{ id: string; created: boolean }> {
  if (!isRealDate(input.date)) throw errors.validation({ fields: { date: "validation.date" } });
  const rules = await loadRules(db);
  if (!inWindow(input.date, bookingWindow(rules))) {
    throw errors.validation({ fields: { date: "validation.bookingWindow" } });
  }
  if (input.startHour < rules.courtOpenHour || input.startHour + input.hours > rules.courtCloseHour) {
    throw errors.validation({ fields: { hours: "validation.bookingHours" } });
  }
  const startsAt = manilaAt(input.date, input.startHour);
  const endsAt = new Date(startsAt.getTime() + input.hours * HOUR);

  try {
    return await db.transaction(async (tx) => {
      const existing = await lockUserAndFind(tx, user.id, idempotencyKey);
      if (existing) return { id: existing, created: false };
      if ((await countActive(tx, user.id, "court")) >= rules.maxActiveCourt) {
        throw errors.conflict("errors.bookingCourtLimit");
      }
      const [row] = await tx
        .insert(bookings)
        .values({
          kind: "court",
          userId: user.id,
          startsAt,
          endsAt,
          purpose: input.purpose ?? null,
          termsVersion: input.termsVersion,
          idempotencyKey,
        })
        .returning({ id: bookings.id });
      if (!row) throw new Error("booking insert returned no row");
      return { id: row.id, created: true };
    });
  } catch (err) {
    if (isExclusionViolation(err)) throw errors.bookingConflict("errors.bookingConflict");
    throw err;
  }
}

// ── Equipment ─────────────────────────────────────────────────────────

/**
 * For each item, the most units already held on any single day between
 * `start` and `end` (active bookings only). Peak-per-day, not a plain sum:
 * a Monday rental and a Friday rental don't compete with each other.
 */
async function peakUse(db: Database | Tx, itemIds: number[], start: Date, end: Date): Promise<Map<number, number>> {
  const peak = new Map<number, number>();
  if (itemIds.length === 0) return peak;
  const rows = await db
    .select({ itemId: bookingLines.itemId, qty: bookingLines.qty, startsAt: bookings.startsAt, endsAt: bookings.endsAt })
    .from(bookingLines)
    .innerJoin(bookings, eq(bookingLines.bookingId, bookings.id))
    .where(
      and(
        inArray(bookingLines.itemId, itemIds),
        eq(bookings.kind, "equipment"),
        inArray(bookings.status, EQUIPMENT_HOLDING),
        lt(bookings.startsAt, end),
        gt(bookings.endsAt, start),
      ),
    );
  for (let day = start.getTime(); day < end.getTime(); day += DAY) {
    const dayEnd = day + DAY;
    const used = new Map<number, number>();
    for (const r of rows) {
      if (r.startsAt.getTime() < dayEnd && r.endsAt.getTime() > day) used.set(r.itemId, (used.get(r.itemId) ?? 0) + r.qty);
    }
    for (const [itemId, qty] of used) peak.set(itemId, Math.max(peak.get(itemId) ?? 0, qty));
  }
  return peak;
}

function checkRange(from: string, to: string) {
  if (!isRealDate(from)) throw errors.validation({ fields: { startDate: "validation.date" } });
  if (!isRealDate(to)) throw errors.validation({ fields: { endDate: "validation.date" } });
  const days = daysBetween(from, to) + 1;
  if (days < 1 || days > BOOKING_RULES.maxEquipmentDays) {
    throw errors.validation({ fields: { endDate: "validation.bookingRange" } });
  }
}

/** How many of each item are free for the whole range (from–to, whole days). */
export async function equipmentAvailability(db: Database, from: string, to: string): Promise<EquipmentAvailability> {
  checkRange(from, to);
  const rules = await loadRules(db);
  const window = bookingWindow(rules);
  const items = await db
    .select({ id: inventoryItems.id, code: inventoryItems.code, totalOwned: inventoryItems.totalOwned })
    .from(inventoryItems)
    .where(and(eq(inventoryItems.active, true), inArray(inventoryItems.code, [...EQUIPMENT_CODES])))
    .orderBy(asc(inventoryItems.id));
  const peak = await peakUse(db, items.map((i) => i.id), manilaAt(from), manilaAt(addDays(to, 1)));
  return {
    from,
    to,
    bookable: inWindow(from, window),
    ...window,
    items: items.map((i) => ({
      code: i.code as EquipmentCode,
      totalOwned: i.totalOwned,
      available: Math.max(0, i.totalOwned - (peak.get(i.id) ?? 0)),
    })),
  };
}

/**
 * Rents chairs / tables / tents for whole days. Over-allocation is prevented
 * in one transaction: the inventory rows are locked (in id order, so two
 * bookings can't deadlock), the peak use per day is summed, and the booking
 * is refused if any item would go over what the barangay owns.
 */
export async function createEquipmentBooking(
  db: Database,
  user: CurrentUser,
  input: EquipmentBookingCreateData,
  idempotencyKey: string,
): Promise<{ id: string; created: boolean }> {
  checkRange(input.startDate, input.endDate);
  const rules = await loadRules(db);
  if (!inWindow(input.startDate, bookingWindow(rules))) {
    throw errors.validation({ fields: { startDate: "validation.bookingWindow" } });
  }
  const startsAt = manilaAt(input.startDate);
  const endsAt = manilaAt(addDays(input.endDate, 1));

  return db.transaction(async (tx) => {
    const existing = await lockUserAndFind(tx, user.id, idempotencyKey);
    if (existing) return { id: existing, created: false };
    if ((await countActive(tx, user.id, "equipment")) >= rules.maxActiveEquipment) {
      throw errors.conflict("errors.bookingEquipmentLimit");
    }

    const codes = input.lines.map((l) => l.itemCode);
    const items = await tx
      .select({ id: inventoryItems.id, code: inventoryItems.code, totalOwned: inventoryItems.totalOwned })
      .from(inventoryItems)
      .where(and(eq(inventoryItems.active, true), inArray(inventoryItems.code, codes)))
      .orderBy(asc(inventoryItems.id))
      .for("update");
    if (items.length !== codes.length) throw errors.validation({ fields: { lines: "errors.equipmentUnavailable" } });

    const peak = await peakUse(tx, items.map((i) => i.id), startsAt, endsAt);
    const short: Record<string, number> = {};
    for (const line of input.lines) {
      const item = items.find((i) => i.code === line.itemCode);
      if (!item) continue;
      const available = Math.max(0, item.totalOwned - (peak.get(item.id) ?? 0));
      if (line.qty > available) short[line.itemCode] = available;
    }
    if (Object.keys(short).length > 0) {
      throw errors.bookingConflict("errors.equipmentNotEnough", { available: short });
    }

    const [row] = await tx
      .insert(bookings)
      .values({
        kind: "equipment",
        userId: user.id,
        startsAt,
        endsAt,
        purpose: input.purpose ?? null,
        termsVersion: input.termsVersion,
        idempotencyKey,
      })
      .returning({ id: bookings.id });
    if (!row) throw new Error("booking insert returned no row");
    await tx.insert(bookingLines).values(
      input.lines.map((line) => ({
        bookingId: row.id,
        itemId: items.find((i) => i.code === line.itemCode)?.id ?? 0,
        qty: line.qty,
      })),
    );
    return { id: row.id, created: true };
  });
}

// ── The resident's bookings ───────────────────────────────────────────

async function linesFor(db: Database | Tx, bookingIds: string[]) {
  const byBooking = new Map<string, { itemCode: EquipmentCode; qty: number }[]>();
  if (bookingIds.length === 0) return byBooking;
  const rows = await db
    .select({ bookingId: bookingLines.bookingId, code: inventoryItems.code, qty: bookingLines.qty })
    .from(bookingLines)
    .innerJoin(inventoryItems, eq(bookingLines.itemId, inventoryItems.id))
    .where(inArray(bookingLines.bookingId, bookingIds))
    .orderBy(asc(inventoryItems.id));
  for (const r of rows) {
    if (!(EQUIPMENT_CODES as readonly string[]).includes(r.code)) continue;
    const list = byBooking.get(r.bookingId) ?? [];
    list.push({ itemCode: r.code as EquipmentCode, qty: r.qty });
    byBooking.set(r.bookingId, list);
  }
  return byBooking;
}

const summaryColumns = {
  id: bookings.id,
  kind: bookings.kind,
  status: bookings.status,
  startsAt: bookings.startsAt,
  endsAt: bookings.endsAt,
  paidAt: bookings.paidAt,
  createdAt: bookings.createdAt,
};

/** The caller's reservations or booked bookings, newest first, cursor-paginated. */
export async function listMyBookings(
  db: Database,
  userId: string,
  group: BookingGroup,
  cursor: string | undefined,
  limit: number,
) {
  const after = decodeCursor(cursor);
  const statuses = group === "booked" ? BOOKED_STATUSES : RESERVATION_STATUSES;
  const where: SQL[] = [eq(bookings.userId, userId), inArray(bookings.status, [...statuses])];
  if (after) {
    const older = or(lt(bookings.createdAt, after.at), and(eq(bookings.createdAt, after.at), lt(bookings.id, after.id)));
    if (older) where.push(older);
  }
  const rows = await db
    .select(summaryColumns)
    .from(bookings)
    .where(and(...where))
    .orderBy(desc(bookings.createdAt), desc(bookings.id))
    .limit(limit + 1);
  const page = paginate(rows, limit, (r) => ({ at: r.createdAt, id: r.id }));
  const lines = await linesFor(db, page.items.map((r) => r.id));
  return {
    items: page.items.map(
      (r): BookingSummary => ({
        id: r.id,
        kind: r.kind,
        status: r.status,
        startsAt: r.startsAt.toISOString(),
        endsAt: r.endsAt.toISOString(),
        lines: lines.get(r.id) ?? [],
        paid: r.paidAt !== null,
        createdAt: r.createdAt.toISOString(),
      }),
    ),
    nextCursor: page.nextCursor,
  };
}

/** One of the caller's bookings. Someone else's is "not found" (no IDOR hints). */
export async function getMyBooking(db: Database | Tx, userId: string, bookingId: string): Promise<BookingDetail> {
  if (!/^[0-9a-f-]{36}$/i.test(bookingId)) throw errors.notFound();
  const [r] = await db
    .select({ ...summaryColumns, purpose: bookings.purpose, reason: bookings.reason })
    .from(bookings)
    .where(and(eq(bookings.id, bookingId), eq(bookings.userId, userId)));
  if (!r) throw errors.notFound();
  const lines = await linesFor(db, [r.id]);
  const cancelBy = new Date(r.startsAt.getTime() - BOOKING_RULES.cancelHoursBefore * HOUR);
  const unpaidReservation = r.status === "pending" && r.paidAt === null;
  return {
    id: r.id,
    kind: r.kind,
    status: r.status,
    startsAt: r.startsAt.toISOString(),
    endsAt: r.endsAt.toISOString(),
    lines: lines.get(r.id) ?? [],
    paid: r.paidAt !== null,
    createdAt: r.createdAt.toISOString(),
    purpose: r.purpose,
    reason: r.status === "rejected" ? r.reason : null,
    holdExpiresAt: unpaidReservation
      ? new Date(r.createdAt.getTime() + BOOKING_RULES.holdHours * HOUR).toISOString()
      : null,
    paidAt: r.paidAt?.toISOString() ?? null,
    canCancel: unpaidReservation && Date.now() <= cancelBy.getTime(),
    cancelBy: cancelBy.toISOString(),
  };
}

/**
 * Residents can cancel an unpaid reservation up to 24h before it starts. Once it is
 * paid (and after approval) it is cancelled at the hall, where the payment is settled.
 */
export async function cancelMyBooking(db: Database, userId: string, bookingId: string): Promise<BookingDetail> {
  if (!/^[0-9a-f-]{36}$/i.test(bookingId)) throw errors.notFound();
  return db.transaction(async (tx) => {
    const [row] = await tx
      .select({ id: bookings.id, status: bookings.status, startsAt: bookings.startsAt, paidAt: bookings.paidAt })
      .from(bookings)
      .where(and(eq(bookings.id, bookingId), eq(bookings.userId, userId)))
      .for("update");
    if (!row) throw errors.notFound();
    if (row.status === "cancelled") return getMyBooking(tx, userId, bookingId);
    if (row.paidAt !== null || row.status === "approved") throw errors.conflict("errors.bookingPaidCancelAtHall");
    if (row.status !== "pending") throw errors.conflict("errors.bookingNotCancellable");
    if (row.startsAt.getTime() - Date.now() < BOOKING_RULES.cancelHoursBefore * HOUR) {
      throw errors.conflict("errors.bookingCancelTooLate");
    }
    await tx.update(bookings).set({ status: "cancelled", updatedAt: new Date() }).where(eq(bookings.id, row.id));
    return getMyBooking(tx, userId, bookingId);
  });
}

/**
 * Unpaid reservations not paid at the hall within 48h expire and release their
 * hold. Paid reservations wait for approval and never expire. Idempotent: only
 * rows still Pending and unpaid change, so a retry is safe.
 * Each resident gets an inbox notification.
 */
export async function expirePendingBookings(db: Database, now = new Date()): Promise<number> {
  return db.transaction(async (tx) => {
    const expired = await tx
      .update(bookings)
      .set({ status: "expired", updatedAt: now })
      .where(and(eq(bookings.status, "pending"), isNull(bookings.paidAt), lt(bookings.createdAt, new Date(now.getTime() - BOOKING_RULES.holdHours * HOUR))))
      .returning({ id: bookings.id, userId: bookings.userId, kind: bookings.kind });
    const notify = expired.filter((b): b is typeof b & { userId: string } => b.userId !== null);
    if (notify.length > 0) {
      await tx.insert(notifications).values(
        notify.map((b) => ({
          userId: b.userId,
          type: "booking_expired",
          entityType: "booking",
          entityId: b.id,
          titleKey: "notifications.types.bookingExpired.title",
          bodyKey: "notifications.types.bookingExpired.body",
          params: { kind: b.kind },
          url: `/bookings/${b.id}`,
        })),
      );
    }
    return expired.length;
  });
}

// ── Staff monitoring (view only) ──────────────────────────────────────

/** Closed bookings that no longer hold anything are left off the staff day views. */
const CLOSED: BookingStatus[] = ["cancelled", "rejected", "expired"];

/** Bookings of one kind overlapping [from, to), earliest first, with the resident's name. */
/**
 * `overdue`: also rentals still picked up whose days ended before `from`. The
 * items are physically out until returned, so they count against stock and show on the day.
 */
async function staffBookings(
  db: Database,
  kind: "court" | "equipment",
  from: Date,
  to: Date,
  { overdue = false } = {},
): Promise<StaffBooking[]> {
  const rows = await db
    .select({
      ...summaryColumns,
      purpose: bookings.purpose,
      reason: bookings.reason,
      // Left join: blocks have no resident, and a deleted account keeps its bookings without a name.
      residentName: sql<string | null>`nullif(${fullName}, '')`,
    })
    .from(bookings)
    .leftJoin(profiles, eq(profiles.userId, bookings.userId))
    .where(
      and(
        eq(bookings.kind, kind),
        sql`${bookings.status} not in (${sql.join(CLOSED.map((c) => sql`${c}`), sql`, `)})`,
        lt(bookings.startsAt, to),
        overdue ? or(gt(bookings.endsAt, from), eq(bookings.status, "picked_up")) : gt(bookings.endsAt, from),
      ),
    )
    .orderBy(asc(bookings.startsAt), asc(bookings.createdAt));
  const lines = kind === "equipment" ? await linesFor(db, rows.map((r) => r.id)) : new Map<string, never[]>();
  return rows.map((r) => ({
    id: r.id,
    kind: r.kind,
    status: r.status,
    startsAt: r.startsAt.toISOString(),
    endsAt: r.endsAt.toISOString(),
    lines: lines.get(r.id) ?? [],
    paid: r.paidAt !== null,
    createdAt: r.createdAt.toISOString(),
    residentName: r.residentName,
    purpose: r.purpose,
    reason: r.reason,
  }));
}

/** The court on one Manila day: every booking and block within its open hours. */
export async function staffCourtDay(db: Database, date: string): Promise<StaffCourtDay> {
  if (!isRealDate(date)) throw errors.validation({ fields: { date: "validation.date" } });
  const rules = await loadRules(db);
  return { date, bookings: await staffBookings(db, "court", manilaAt(date, rules.courtOpenHour), manilaAt(date, rules.courtCloseHour)) };
}

/** Rentals touching one Manila day, and per item what they hold against what the barangay owns. */
export async function staffInventoryDay(db: Database, date: string): Promise<StaffInventoryDay> {
  if (!isRealDate(date)) throw errors.validation({ fields: { date: "validation.date" } });
  const [items, rentals] = await Promise.all([
    db
      .select({ code: inventoryItems.code, totalOwned: inventoryItems.totalOwned })
      .from(inventoryItems)
      .where(and(eq(inventoryItems.active, true), inArray(inventoryItems.code, [...EQUIPMENT_CODES])))
      .orderBy(asc(inventoryItems.id)),
    staffBookings(db, "equipment", manilaAt(date), manilaAt(addDays(date, 1)), { overdue: true }),
  ]);
  const held = (code: string, statuses: BookingStatus[]) =>
    rentals
      .filter((r) => statuses.includes(r.status))
      .reduce((sum, r) => sum + (r.lines.find((l) => l.itemCode === code)?.qty ?? 0), 0);
  return {
    date,
    items: items.map((i) => {
      const reserved = held(i.code, ["pending", "approved"]);
      const out = held(i.code, ["picked_up"]);
      return { code: i.code as EquipmentCode, totalOwned: i.totalOwned, reserved, out, available: Math.max(0, i.totalOwned - reserved - out) };
    }),
    rentals,
  };
}

/** Active rentals on any day, earliest pickup first, cursor-paginated by (startsAt, id). */
export function listBorrowers(db: Database, cursor: string | undefined, limit: number) {
  return staffList(db, [eq(bookings.kind, "equipment"), inArray(bookings.status, EQUIPMENT_HOLDING)], cursor, limit);
}

/** The approvals queue: every Pending court booking and rental, soonest first. */
export function listPendingBookings(db: Database, cursor: string | undefined, limit: number) {
  return staffList(db, [eq(bookings.status, "pending")], cursor, limit);
}

/** Bookings matching `filters` with the resident's name and purok, by (startsAt, id). */
async function staffList(db: Database, filters: SQL[], cursor: string | undefined, limit: number) {
  const after = decodeCursor(cursor);
  const where = [...filters];
  if (after) {
    const later = or(gt(bookings.startsAt, after.at), and(eq(bookings.startsAt, after.at), gt(bookings.id, after.id)));
    if (later) where.push(later);
  }
  const rows = await db
    .select({
      ...summaryColumns,
      userId: bookings.userId,
      purpose: bookings.purpose,
      reason: bookings.reason,
      residentName: sql<string | null>`nullif(${fullName}, '')`,
      purokName: puroks.name,
    })
    .from(bookings)
    .leftJoin(profiles, eq(profiles.userId, bookings.userId))
    .leftJoin(puroks, eq(profiles.purokId, puroks.id))
    .where(and(...where))
    .orderBy(asc(bookings.startsAt), asc(bookings.id))
    .limit(limit + 1);
  const page = paginate(rows, limit, (r) => ({ at: r.startsAt, id: r.id }));
  const lines = await linesFor(db, page.items.map((r) => r.id));
  return {
    items: page.items.map(
      (r): StaffBorrower => ({
        id: r.id,
        kind: r.kind,
        status: r.status,
        startsAt: r.startsAt.toISOString(),
        endsAt: r.endsAt.toISOString(),
        lines: lines.get(r.id) ?? [],
        paid: r.paidAt !== null,
        createdAt: r.createdAt.toISOString(),
        residentName: r.residentName,
        purpose: r.purpose,
        reason: r.reason,
        userId: r.residentName === null ? null : r.userId,
        purokName: r.purokName,
      }),
    ),
    nextCursor: page.nextCursor,
  };
}

/**
 * A staff decision on a Pending booking (bookings.process), in one transaction:
 * - mark_paid: the resident paid at the hall (paid_at/paid_by, no amount). Not a
 *   status change, so it is audited and notified here. Repeating it is a no-op.
 * - approve: paid only; it then shows to the resident as Booked.
 * - reject: with a reason the resident sees.
 * - pick_up / return: the rental handover at the hall (equipment only), so stock
 *   shows the items as out until they come back.
 */
export async function processBooking(
  db: Database,
  actor: { id: string; ip?: string },
  bookingId: string,
  input: BookingActionData,
) {
  if (!/^[0-9a-f-]{36}$/i.test(bookingId)) throw errors.notFound();
  await db.transaction(async (tx) => {
    if (input.action === "approve") {
      await transitionBooking(tx, {
        bookingId,
        to: "approved",
        actorId: actor.id,
        ip: actor.ip,
        check: (row) => {
          if (row.paidAt === null) throw errors.conflict("errors.bookingNotPaid");
        },
      });
      return;
    }
    if (input.action === "reject") {
      await transitionBooking(tx, { bookingId, to: "rejected", actorId: actor.id, reason: input.reason, ip: actor.ip });
      return;
    }
    if (input.action === "pick_up" || input.action === "return") {
      await transitionBooking(tx, {
        bookingId,
        to: input.action === "pick_up" ? "picked_up" : "returned",
        actorId: actor.id,
        ip: actor.ip,
        check: (row) => {
          if (row.kind !== "equipment") throw errors.conflict("errors.bookingChanged");
        },
      });
      return;
    }
    const [row] = await tx
      .select({ id: bookings.id, status: bookings.status, userId: bookings.userId, kind: bookings.kind, paidAt: bookings.paidAt })
      .from(bookings)
      .where(eq(bookings.id, bookingId))
      .for("update");
    if (!row) throw errors.notFound();
    if (row.paidAt !== null) return;
    if (row.status !== "pending") throw errors.conflict("errors.bookingChanged");
    const now = new Date();
    await tx.update(bookings).set({ paidAt: now, paidBy: actor.id, updatedAt: now }).where(eq(bookings.id, row.id));
    await audit(tx, {
      actorId: actor.id,
      action: "booking.mark_paid",
      entityType: "booking",
      entityId: row.id,
      before: { paid: false },
      after: { paid: true },
      ip: actor.ip,
    });
    if (row.userId) {
      await notify(tx, [row.userId], {
        type: "booking_paid",
        entityType: "booking",
        entityId: row.id,
        titleKey: "notifications.types.bookingPaid.title",
        bodyKey: "notifications.types.bookingPaid.body",
        params: { kind: row.kind },
        url: `/bookings/${row.id}`,
      });
    }
  });
}

// ── Court blocks (staff) ──────────────────────────────────────────────

/**
 * Closes the court for some hours of one day: a `blocked` court booking with no
 * resident, labelled with `reason`. The exclusion constraint refuses it if any
 * Pending or Booked reservation holds one of those hours (23P01 →
 * BOOKING_CONFLICT "blockConflict"): staff reject or move those first.
 * Idempotent on the Idempotency-Key. Audited.
 */
export async function createCourtBlock(
  db: Database,
  actor: { id: string; ip?: string },
  input: CourtBlockCreateData,
  idempotencyKey: string,
): Promise<{ id: string; created: boolean }> {
  if (!isRealDate(input.date)) throw errors.validation({ fields: { date: "validation.date" } });
  if (input.date < manilaToday()) throw errors.validation({ fields: { date: "validation.blockPast" } });
  const rules = await loadRules(db);
  if (input.startHour < rules.courtOpenHour || input.startHour + input.hours > rules.courtCloseHour) {
    throw errors.validation({ fields: { hours: "validation.bookingHours" } });
  }
  const startsAt = manilaAt(input.date, input.startHour);
  const endsAt = new Date(startsAt.getTime() + input.hours * HOUR);
  // Blocks have no resident, so the (user_id, key) unique index doesn't dedupe them: look the key up.
  const findExisting = async (q: Database | Tx) => {
    const [row] = await q
      .select({ id: bookings.id })
      .from(bookings)
      .where(and(isNull(bookings.userId), eq(bookings.status, "blocked"), eq(bookings.idempotencyKey, idempotencyKey)));
    return row?.id ?? null;
  };

  try {
    return await db.transaction(async (tx) => {
      const existing = await findExisting(tx);
      if (existing) return { id: existing, created: false };
      const [row] = await tx
        .insert(bookings)
        .values({ kind: "court", userId: null, status: "blocked", reason: input.reason, startsAt, endsAt, idempotencyKey })
        .returning({ id: bookings.id });
      if (!row) throw new Error("block insert returned no row");
      await audit(tx, {
        actorId: actor.id,
        action: "booking.block",
        entityType: "booking",
        entityId: row.id,
        before: null,
        after: { startsAt: startsAt.toISOString(), endsAt: endsAt.toISOString(), reason: input.reason },
        ip: actor.ip,
      });
      return { id: row.id, created: true };
    });
  } catch (err) {
    if (isExclusionViolation(err)) {
      // A retry that lost the race to its own first attempt overlaps that block: return it.
      const existing = await findExisting(db);
      if (existing) return { id: existing, created: false };
      throw errors.bookingConflict("errors.blockConflict");
    }
    throw err;
  }
}

/** Reopens the hours of a court block (deletes the row). Only blocks can be removed this way. Audited. */
export async function deleteCourtBlock(db: Database, actor: { id: string; ip?: string }, blockId: string) {
  if (!/^[0-9a-f-]{36}$/i.test(blockId)) throw errors.notFound();
  await db.transaction(async (tx) => {
    const [row] = await tx
      .select({ id: bookings.id, kind: bookings.kind, status: bookings.status, startsAt: bookings.startsAt, endsAt: bookings.endsAt, reason: bookings.reason })
      .from(bookings)
      .where(eq(bookings.id, blockId))
      .for("update");
    if (!row || row.kind !== "court" || row.status !== "blocked") throw errors.notFound();
    await tx.delete(bookings).where(eq(bookings.id, row.id));
    await audit(tx, {
      actorId: actor.id,
      action: "booking.unblock",
      entityType: "booking",
      entityId: row.id,
      before: { startsAt: row.startsAt.toISOString(), endsAt: row.endsAt.toISOString(), reason: row.reason },
      after: null,
      ip: actor.ip,
    });
  });
}

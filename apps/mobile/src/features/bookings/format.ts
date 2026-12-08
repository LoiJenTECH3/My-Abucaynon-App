import { TIMEZONE, type BookingSummary } from "@abucaynon/shared";

import i18n from "@/i18n";
import { formatTime } from "@/lib/format";

const locale = () => (i18n.language === "fil" ? "fil-PH" : "en-PH");

/** Noon on a Manila calendar day, safe to format in any device time zone. */
export function dayInstant(date: string): Date {
  return new Date(`${date}T12:00:00+08:00`);
}

/** "Tue, Dec 15" for a "YYYY-MM-DD" day (or an ISO instant). */
export function formatDay(dateOrIso: string): string {
  const d = /^\d{4}-\d{2}-\d{2}$/.test(dateOrIso) ? dayInstant(dateOrIso) : new Date(dateOrIso);
  return new Intl.DateTimeFormat(locale(), { timeZone: TIMEZONE, weekday: "short", month: "short", day: "numeric" }).format(d);
}

/** "December 2026". */
export function formatMonth(date: string): string {
  return new Intl.DateTimeFormat(locale(), { timeZone: TIMEZONE, month: "long", year: "numeric" }).format(dayInstant(date));
}

/** "7:00 PM – 9:00 PM". */
export function formatTimeRange(startsAt: string, endsAt: string): string {
  return `${formatTime(startsAt)} – ${formatTime(endsAt)}`;
}

/** Manila "YYYY-MM-DD" of an instant. */
export function manilaDay(iso: string | Date): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TIMEZONE, year: "numeric", month: "2-digit", day: "2-digit" }).format(
    typeof iso === "string" ? new Date(iso) : iso,
  );
}

/** When a booking is: court → "Tue, Dec 15 · 7:00 PM – 9:00 PM"; equipment → "Tue, Dec 15 – Wed, Dec 16". */
export function formatBookingWhen(booking: Pick<BookingSummary, "kind" | "startsAt" | "endsAt">): string {
  if (booking.kind === "court") return `${formatDay(booking.startsAt)} · ${formatTimeRange(booking.startsAt, booking.endsAt)}`;
  // Equipment ends at midnight after the last day.
  const lastDay = manilaDay(new Date(new Date(booking.endsAt).getTime() - 1));
  const firstDay = manilaDay(booking.startsAt);
  return firstDay === lastDay ? formatDay(firstDay) : `${formatDay(firstDay)} – ${formatDay(lastDay)}`;
}

/** Calendar arithmetic on "YYYY-MM-DD". */
export function addDays(date: string, days: number): string {
  return new Date(Date.parse(`${date}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
}

/** 0 = Sunday … 6 = Saturday, for a "YYYY-MM-DD" day. */
export function weekday(date: string): number {
  return new Date(`${date}T00:00:00Z`).getUTCDay();
}

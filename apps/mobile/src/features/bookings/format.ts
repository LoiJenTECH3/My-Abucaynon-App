import { TIMEZONE, type BookingSummary } from "@abucaynon/shared";

import { formatDay } from "@/lib/calendar";
import { formatTime } from "@/lib/format";

export { addDays, dayInstant, formatDay, formatMonth, weekday } from "@/lib/calendar";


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


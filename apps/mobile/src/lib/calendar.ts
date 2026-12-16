import { TIMEZONE } from "@abucaynon/shared";

import i18n from "@/i18n";

/* Calendar-day helpers on Manila "YYYY-MM-DD" strings (no device time zone involved). */

export const calendarLocale = () => (i18n.language === "fil" ? "fil-PH" : "en-PH");
const locale = calendarLocale;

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

/** Calendar arithmetic on "YYYY-MM-DD". */
export function addDays(date: string, days: number): string {
  return new Date(Date.parse(`${date}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
}

/** 0 = Sunday … 6 = Saturday, for a "YYYY-MM-DD" day. */
export function weekday(date: string): number {
  return new Date(`${date}T00:00:00Z`).getUTCDay();
}

/** "YYYY-MM-01" of the month a day is in. */
export function monthStart(date: string): string {
  return `${date.slice(0, 7)}-01`;
}

/** First day of the month `months` away from the month of `date`. */
export function addMonths(date: string, months: number): string {
  const [y, m] = date.split("-").map(Number) as [number, number];
  const d = new Date(Date.UTC(y, m - 1 + months, 1));
  return d.toISOString().slice(0, 10);
}

/** Number of days in the month of `date`. */
export function daysInMonth(date: string): number {
  const [y, m] = date.split("-").map(Number) as [number, number];
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

import { TIMEZONE } from "@abucaynon/shared";

import i18n from "@/i18n";

const locale = () => (i18n.language === "fil" ? "fil-PH" : "en-PH");

/** "Dec 8, 2026" in Asia/Manila. */
export function formatDate(iso: string): string {
  return new Intl.DateTimeFormat(locale(), { timeZone: TIMEZONE, dateStyle: "medium" }).format(new Date(iso));
}

/** "Tue, Dec 8 · 7:00 AM" in Asia/Manila. */
export function formatDateTime(iso: string): string {
  const d = new Date(iso);
  const day = new Intl.DateTimeFormat(locale(), { timeZone: TIMEZONE, weekday: "short", month: "short", day: "numeric" }).format(d);
  const time = new Intl.DateTimeFormat(locale(), { timeZone: TIMEZONE, hour: "numeric", minute: "2-digit" }).format(d);
  return `${day} · ${time}`;
}

export function formatTime(iso: string): string {
  return new Intl.DateTimeFormat(locale(), { timeZone: TIMEZONE, hour: "numeric", minute: "2-digit" }).format(new Date(iso));
}

/** Hour only, e.g. "6 AM": for compact time grids. */
export function formatHour(iso: string): string {
  return new Intl.DateTimeFormat(locale(), { timeZone: TIMEZONE, hour: "numeric" }).format(new Date(iso));
}

/** Hour of day (0–23) in Asia/Manila, for the greeting. */
export function manilaHour(now = new Date()): number {
  return Number(new Intl.DateTimeFormat("en-US", { timeZone: TIMEZONE, hour: "numeric", hourCycle: "h23" }).format(now));
}

/** Calendar date "YYYY-MM-DD" in Asia/Manila, `daysAgo` days before `now`. */
export function manilaDate(daysAgo = 0, now = new Date()): string {
  // en-CA formats as YYYY-MM-DD.
  return new Intl.DateTimeFormat("en-CA", { timeZone: TIMEZONE, year: "numeric", month: "2-digit", day: "2-digit" }).format(
    new Date(now.getTime() - daysAgo * 86_400_000),
  );
}

/** Short badge text: "9+" above nine. */
export function badgeCount(n: number): string | null {
  if (n <= 0) return null;
  return n > 9 ? "9+" : String(n);
}

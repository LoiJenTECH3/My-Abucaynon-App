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

/** Hour of day (0–23) in Asia/Manila, for the greeting. */
export function manilaHour(now = new Date()): number {
  return Number(new Intl.DateTimeFormat("en-US", { timeZone: TIMEZONE, hour: "numeric", hourCycle: "h23" }).format(now));
}

/** Short badge text: "9+" above nine. */
export function badgeCount(n: number): string | null {
  if (n <= 0) return null;
  return n > 9 ? "9+" : String(n);
}

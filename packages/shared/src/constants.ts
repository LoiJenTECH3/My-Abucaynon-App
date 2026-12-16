export const TIMEZONE = "Asia/Manila";

/** Bump when the privacy policy text changes; users are re-prompted for consent (SPEC §3G). */
export const PRIVACY_POLICY_VERSION = "2026-12-08";
/** Effective date shown at the top of the policy (YYYY-MM-DD, Asia/Manila). */
export const PRIVACY_POLICY_EFFECTIVE = "2026-12-08";

/**
 * Version of the Booking and Rental Terms (Covered Court and equipment). Every new
 * reservation must send this exact value, so each booking records which terms the
 * resident agreed to. Bump it when the terms text changes.
 */
export const BOOKING_TERMS_VERSION = "2026-12-10";

/**
 * Data Protection Officer contact for the policy. The barangay must name its DPO
 * (PLAN.md prerequisites); until then the policy points residents to the hall.
 * Set this to the DPO's official email once the barangay provides it.
 */
export const DPO_EMAIL: string | null = null;

/** Puroks 1–9 (confirmed by the barangay, PLAN.md prerequisites). */
export const PUROK_COUNT = 9;

/**
 * Hall hours for verification and pickups: Mon–Fri, 8:00–12:00 and 13:00–17:00.
 * `day` is 1 = Monday … 5 = Friday. Times are local (Asia/Manila), 24h "HH:mm".
 */
export const HALL_HOURS = {
  days: [1, 2, 3, 4, 5],
  sessions: [
    { open: "08:00", close: "12:00" },
    { open: "13:00", close: "17:00" },
  ],
} as const;

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/** The hall session open at `now` (Asia/Manila), or null when the hall is closed. */
export function hallSessionAt(now: Date): { open: string; close: string } | null {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: TIMEZONE,
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);
  const part = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  if (!(HALL_HOURS.days as readonly number[]).includes(WEEKDAYS.indexOf(part("weekday")))) return null;
  const time = `${part("hour")}:${part("minute")}`;
  return HALL_HOURS.sessions.find((s) => time >= s.open && time < s.close) ?? null;
}

export const SUFFIXES = ["Jr.", "Sr.", "II", "III", "IV", "V"] as const;
export const SEXES = ["male", "female"] as const;
export const CIVIL_STATUSES = ["single", "married", "widowed", "separated"] as const;
export type CivilStatus = (typeof CIVIL_STATUSES)[number];

export const DEFAULT_PAGE_SIZE = 20;
export const MAX_PAGE_SIZE = 50;

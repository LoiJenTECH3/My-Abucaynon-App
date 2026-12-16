/**
 * Fixed permission keys (SPEC §1). Roles in the database are editable bundles of these keys;
 * the keys themselves only change in code.
 */
export const PERMISSIONS = [
  "announcements.read",
  "activities.read",
  "lostfound.read",
  "requests.create",
  "reports.create",
  "bookings.create",
  "lostfound.post",
  "lostfound.claim",
  "activities.remind",
  "requests.process",
  "residents.verify",
  "residents.view",
  "reports.view_all",
  "reports.assign",
  "reports.handle_assigned",
  "reports.view_reporter_identity",
  "bookings.process",
  "inventory.manage",
  "blocked_dates.manage",
  "lostfound.moderate",
  "lostfound.process_claims",
  "announcements.manage",
  "announcements.push",
  "activities.manage",
  "roles.manage",
  "users.assign_role",
  "committees.manage",
  "settings.manage",
  "audit.view",
  "analytics.view",
  "analytics.export",
] as const;

export type Permission = (typeof PERMISSIONS)[number];

export const ROLE_KEYS = ["resident", "staff", "official", "tanod", "super_admin"] as const;
export type RoleKey = (typeof ROLE_KEYS)[number];

/** System roles can't be deleted (SPEC §1). */
export const SYSTEM_ROLES: readonly RoleKey[] = ["resident", "super_admin"];

const READ: Permission[] = ["announcements.read", "activities.read", "lostfound.read"];

/**
 * Actions a resident may take only once staff have verified them in person.
 * The Resident role holds these keys, but they are dropped from a user's
 * effective permissions until `verified_at` is set (SPEC §1, "Res-unverified" column).
 */
export const VERIFIED_ONLY: readonly Permission[] = [
  "requests.create",
  "reports.create",
  "bookings.create",
  "lostfound.post",
  "lostfound.claim",
  "activities.remind",
];

const STAFF_EXTRA: Permission[] = [
  "requests.process",
  "residents.verify",
  "residents.view",
  "reports.view_all",
  "reports.assign",
  "reports.view_reporter_identity",
  "bookings.process",
  "inventory.manage",
  "blocked_dates.manage",
  "lostfound.moderate",
  "lostfound.process_claims",
  "announcements.manage",
  "announcements.push",
  "activities.manage",
];

/** Default role bundles from the SPEC §1 matrix. Seeded into `roles` / `role_permissions`. */
export const DEFAULT_ROLE_BUNDLES: Record<RoleKey, readonly Permission[]> = {
  resident: [...READ, ...VERIFIED_ONLY],
  staff: [...READ, ...VERIFIED_ONLY, ...STAFF_EXTRA],
  official: [
    ...READ,
    ...VERIFIED_ONLY,
    "reports.handle_assigned",
    "announcements.manage",
    "announcements.push",
    "activities.manage",
  ],
  tanod: [...READ, ...VERIFIED_ONLY, "reports.handle_assigned"],
  super_admin: PERMISSIONS,
};

/** Keys that only staff-type roles hold. Any of these unlocks the (staff) area. */
export const STAFF_PERMISSIONS: readonly Permission[] = [
  ...STAFF_EXTRA,
  "reports.handle_assigned",
  "roles.manage",
  "users.assign_role",
  "committees.manage",
  "settings.manage",
  "audit.view",
  "analytics.view",
  "analytics.export",
];

/**
 * The permissions a user actually has: their role's bundle, minus the
 * verified-only actions while they are unverified. The API computes this from
 * the database on every request; the app only uses the copy from /v1/me to
 * decide what to show.
 */
export function effectivePermissions(
  rolePermissions: readonly Permission[],
  verified: boolean,
): Permission[] {
  const keys = new Set(rolePermissions);
  if (!verified) for (const key of VERIFIED_ONLY) keys.delete(key);
  return PERMISSIONS.filter((key) => keys.has(key));
}

export function isPermission(value: string): value is Permission {
  return (PERMISSIONS as readonly string[]).includes(value);
}

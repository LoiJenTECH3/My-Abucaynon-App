/**
 * Reference data seed. Safe to run again: every insert is an upsert.
 *   pnpm db:seed
 * Optional: SEED_SUPERADMIN_CLERK_ID binds a Clerk user to the Super Admin role.
 */
import {
  DEFAULT_ROLE_BUNDLES,
  PERMISSIONS,
  PUROK_COUNT,
  ROLE_KEYS,
  SYSTEM_ROLES,
  type RoleKey,
  DEFAULT_DOCUMENT_FIELDS,
} from "@abucaynon/shared";
import { config } from "dotenv";
import { eq, sql } from "drizzle-orm";

import { createDb } from "./index";
import {
  committees,
  documentTypes,
  inventoryItems,
  permissions,
  puroks,
  reportCategories,
  rolePermissions,
  roles,
  settings,
  users,
} from "./schema";

config({ path: new URL("../../../.env", import.meta.url).pathname, quiet: true });

const ROLE_NAMES: Record<RoleKey, string> = {
  resident: "Resident",
  staff: "Staff",
  official: "Official",
  tanod: "Tanod",
  super_admin: "Super Admin",
};

/** Placeholder committees until the barangay supplies the real list (PLAN.md prerequisites). */
const COMMITTEES = [
  "Peace and Order",
  "Health and Sanitation",
  "Infrastructure",
  "Environment",
  "General Concerns",
] as const;

const CATEGORY_COMMITTEE = {
  noise: "Peace and Order",
  garbage: "Health and Sanitation",
  drainage: "Infrastructure",
  street_lights: "Infrastructure",
  road_damage: "Infrastructure",
  peace_order: "Peace and Order",
  stray_animals: "Health and Sanitation",
  others: "General Concerns",
} as const;

/** Placeholder counts until the barangay confirms the inventory. */
const INVENTORY = [
  { code: "chairs", name: "Monobloc chairs", totalOwned: 100 },
  { code: "tables", name: "Folding tables", totalOwned: 20 },
  { code: "tents", name: "Tents", totalOwned: 4 },
];

export async function seed(databaseUrl: string) {
  const { db, pool } = createDb(databaseUrl, 1);
  try {
    await db.transaction(async (tx) => {
      await tx
        .insert(puroks)
        .values(Array.from({ length: PUROK_COUNT }, (_, i) => ({ id: i + 1, name: `Purok ${i + 1}` })))
        .onConflictDoNothing();

      await tx
        .insert(permissions)
        .values(PERMISSIONS.map((key) => ({ key })))
        .onConflictDoNothing();

      for (const key of ROLE_KEYS) {
        const [role] = await tx
          .insert(roles)
          .values({ key, name: ROLE_NAMES[key], isSystem: SYSTEM_ROLES.includes(key) })
          .onConflictDoUpdate({ target: roles.key, set: { isSystem: SYSTEM_ROLES.includes(key) } })
          .returning({ id: roles.id });
        if (!role) throw new Error(`role ${key} not saved`);
        // Default bundles only on first seed: roles are editable later, so don't overwrite links.
        await tx
          .insert(rolePermissions)
          .values(DEFAULT_ROLE_BUNDLES[key].map((permissionKey) => ({ roleId: role.id, permissionKey })))
          .onConflictDoNothing();
      }

      // Extra fields per document (shown on the request form). Re-running the seed
      // refreshes them; names stay as staff left them.
      await tx
        .insert(documentTypes)
        .values([
          {
            code: "barangay_clearance",
            nameEn: "Barangay Clearance",
            nameFil: "Barangay Clearance",
            requiredFields: DEFAULT_DOCUMENT_FIELDS.barangay_clearance,
          },
          {
            code: "certificate_of_residency",
            nameEn: "Certificate of Residency",
            nameFil: "Sertipiko ng Paninirahan",
            requiredFields: DEFAULT_DOCUMENT_FIELDS.certificate_of_residency,
          },
          {
            code: "certificate_of_indigency",
            nameEn: "Certificate of Indigency",
            nameFil: "Sertipiko ng Indigency",
            requiredFields: DEFAULT_DOCUMENT_FIELDS.certificate_of_indigency,
          },
        ])
        .onConflictDoUpdate({ target: documentTypes.code, set: { requiredFields: sql`excluded.required_fields` } });

      await tx
        .insert(committees)
        .values(COMMITTEES.map((name) => ({ name })))
        .onConflictDoNothing();
      const committeeRows = await tx.select().from(committees);
      const committeeId = (name: string) => committeeRows.find((c) => c.name === name)?.id ?? null;
      await tx
        .insert(reportCategories)
        .values(
          Object.entries(CATEGORY_COMMITTEE).map(([code, committee]) => ({
            code: code as keyof typeof CATEGORY_COMMITTEE,
            defaultCommitteeId: committeeId(committee),
          })),
        )
        .onConflictDoNothing();

      await tx.insert(inventoryItems).values(INVENTORY).onConflictDoNothing();

      await tx
        .insert(settings)
        .values([
          { key: "booking.min_days_ahead", value: 1 },
          { key: "booking.max_days_ahead", value: 60 },
          { key: "booking.max_active_court", value: 2 },
          { key: "booking.max_active_equipment", value: 1 },
          { key: "court.hours", value: { open: "07:00", close: "01:00" } },
        ])
        .onConflictDoNothing();

      const superAdminClerkId = process.env.SEED_SUPERADMIN_CLERK_ID;
      if (superAdminClerkId) {
        const [admin] = await tx.select({ id: roles.id }).from(roles).where(eq(roles.key, "super_admin"));
        if (!admin) throw new Error("super_admin role missing");
        await tx
          .insert(users)
          .values({ clerkUserId: superAdminClerkId, roleId: admin.id, verifiedAt: sql`now()` })
          .onConflictDoUpdate({ target: users.clerkUserId, set: { roleId: admin.id } });
      }
    });
  } finally {
    await pool.end();
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const url = process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL;
  if (!url) throw new Error("Set DATABASE_URL_UNPOOLED in the repo-root .env");
  seed(url)
    .then(() => console.log("Seed complete."))
    .catch((err: unknown) => {
      console.error(err);
      process.exitCode = 1;
    });
}

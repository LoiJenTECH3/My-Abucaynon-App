/**
 * Drizzle schema (SPEC §4). Change it only through `drizzle-kit generate` → `migrate`.
 *
 * Sprint 1 tables are complete. Module tables (requests, reports, bookings,
 * lost & found, announcements, activities, notifications) carry the columns the
 * dashboard reads today; their later sprints add the remaining tables and
 * constraints (photos, assignments, booking exclusion constraint, claims, ...).
 */
import {
  ANNOUNCEMENT_CATEGORIES,
  BOOKING_STATUSES,
  DOCUMENT_TYPE_CODES,
  LOST_FOUND_STATUSES,
  REPORT_CATEGORY_CODES,
  REPORT_STATUSES,
  REQUEST_STATUSES,
} from "@abucaynon/shared";
import { sql } from "drizzle-orm";
import {
  boolean,
  date,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  serial,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();
const updatedAt = () =>
  timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date());

export const requestStatus = pgEnum("request_status", REQUEST_STATUSES);
export const reportStatus = pgEnum("report_status", REPORT_STATUSES);
export const bookingStatus = pgEnum("booking_status", BOOKING_STATUSES);
export const bookingKind = pgEnum("booking_kind", ["court", "equipment"]);
export const lostFoundStatus = pgEnum("lost_found_status", LOST_FOUND_STATUSES);
export const lostFoundType = pgEnum("lost_found_type", ["lost", "found"]);
export const announcementCategory = pgEnum("announcement_category", ANNOUNCEMENT_CATEGORIES);
export const sex = pgEnum("sex", ["male", "female"]);
export const locale = pgEnum("locale", ["en", "fil"]);

// ── Roles & permissions ─────────────────────────────────────────────

export const roles = pgTable("roles", {
  id: serial("id").primaryKey(),
  key: text("key").notNull().unique(),
  name: text("name").notNull(),
  isSystem: boolean("is_system").notNull().default(false),
  createdAt: createdAt(),
});

/** Seeded from PERMISSIONS in packages/shared. */
export const permissions = pgTable("permissions", {
  key: text("key").primaryKey(),
});

export const rolePermissions = pgTable(
  "role_permissions",
  {
    roleId: integer("role_id")
      .notNull()
      .references(() => roles.id, { onDelete: "cascade" }),
    permissionKey: text("permission_key")
      .notNull()
      .references(() => permissions.key, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.roleId, t.permissionKey] })],
);

// ── Users, profiles, consent ────────────────────────────────────────

export const puroks = pgTable("puroks", {
  id: integer("id").primaryKey(),
  name: text("name").notNull().unique(),
});

export const users = pgTable(
  "users",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    clerkUserId: text("clerk_user_id").notNull().unique(),
    email: text("email"),
    roleId: integer("role_id")
      .notNull()
      .references(() => roles.id),
    verifiedAt: timestamp("verified_at", { withTimezone: true }),
    verifiedBy: uuid("verified_by"),
    flaggedAt: timestamp("flagged_at", { withTimezone: true }),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
    locale: locale("locale"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("users_role_idx").on(t.roleId)],
);

export const profiles = pgTable("profiles", {
  userId: uuid("user_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  firstName: text("first_name").notNull(),
  middleName: text("middle_name"),
  lastName: text("last_name").notNull(),
  suffix: text("suffix"),
  birthdate: date("birthdate").notNull(),
  sex: sex("sex").notNull(),
  purokId: integer("purok_id")
    .notNull()
    .references(() => puroks.id),
  addressLine: text("address_line").notNull(),
  phone: text("phone").notNull(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const consents = pgTable(
  "consents",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    policyVersion: text("policy_version").notNull(),
    acceptedAt: timestamp("accepted_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("consents_user_version_uq").on(t.userId, t.policyVersion)],
);

// ── Audit & settings ───────────────────────────────────────────────

/** Append-only: there is no update or delete route. */
export const auditLogs = pgTable(
  "audit_logs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    actorId: uuid("actor_id").references(() => users.id),
    action: text("action").notNull(),
    entityType: text("entity_type").notNull(),
    entityId: text("entity_id"),
    before: jsonb("before"),
    after: jsonb("after"),
    ip: text("ip"),
    createdAt: createdAt(),
  },
  (t) => [index("audit_entity_idx").on(t.entityType, t.entityId)],
);

export const settings = pgTable("settings", {
  key: text("key").primaryKey(),
  value: jsonb("value").notNull(),
  updatedAt: updatedAt(),
});

// ── Document requests (Sprint 4 adds history/attachments routes) ─────

export const documentTypes = pgTable("document_types", {
  id: serial("id").primaryKey(),
  code: text("code", { enum: DOCUMENT_TYPE_CODES }).notNull().unique(),
  nameEn: text("name_en").notNull(),
  nameFil: text("name_fil").notNull(),
  requiredFields: jsonb("required_fields").notNull().default(sql`'[]'::jsonb`),
  active: boolean("active").notNull().default(true),
});

export const documentRequests = pgTable(
  "document_requests",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    referenceNo: text("reference_no").notNull().unique(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id),
    documentTypeId: integer("document_type_id")
      .notNull()
      .references(() => documentTypes.id),
    purpose: text("purpose").notNull(),
    fields: jsonb("fields").notNull().default(sql`'{}'::jsonb`),
    status: requestStatus("status").notNull().default("submitted"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index("document_requests_user_idx").on(t.userId, t.createdAt),
    // One open request per document type per resident (SPEC §3A).
    uniqueIndex("document_requests_one_open_uq")
      .on(t.userId, t.documentTypeId)
      .where(sql`status NOT IN ('released', 'rejected')`),
  ],
);

export const requestStatusHistory = pgTable("request_status_history", {
  id: uuid("id").primaryKey().defaultRandom(),
  requestId: uuid("request_id")
    .notNull()
    .references(() => documentRequests.id, { onDelete: "cascade" }),
  fromStatus: requestStatus("from_status"),
  toStatus: requestStatus("to_status").notNull(),
  actorId: uuid("actor_id").references(() => users.id),
  reason: text("reason"),
  createdAt: createdAt(),
});

// ── Reports (Sprint 6–7 add photos, assignments, comments) ───────────

export const committees = pgTable("committees", {
  id: serial("id").primaryKey(),
  name: text("name").notNull().unique(),
});

export const reportCategories = pgTable("report_categories", {
  id: serial("id").primaryKey(),
  code: text("code", { enum: REPORT_CATEGORY_CODES }).notNull().unique(),
  defaultCommitteeId: integer("default_committee_id").references(() => committees.id),
});

export const reports = pgTable(
  "reports",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id),
    categoryId: integer("category_id")
      .notNull()
      .references(() => reportCategories.id),
    description: text("description").notNull(),
    purokId: integer("purok_id")
      .notNull()
      .references(() => puroks.id),
    landmark: text("landmark"),
    hideIdentity: boolean("hide_identity").notNull().default(false),
    status: reportStatus("status").notNull().default("received"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("reports_user_idx").on(t.userId, t.createdAt)],
);

// ── Bookings (Sprint 8 adds the btree_gist exclusion constraint) ─────

export const inventoryItems = pgTable("inventory_items", {
  id: serial("id").primaryKey(),
  code: text("code").notNull().unique(),
  name: text("name").notNull(),
  totalOwned: integer("total_owned").notNull(),
  active: boolean("active").notNull().default(true),
});

export const bookings = pgTable(
  "bookings",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    kind: bookingKind("kind").notNull(),
    userId: uuid("user_id").references(() => users.id),
    status: bookingStatus("status").notNull().default("pending"),
    purpose: text("purpose"),
    startsAt: timestamp("starts_at", { withTimezone: true }).notNull(),
    endsAt: timestamp("ends_at", { withTimezone: true }).notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("bookings_user_idx").on(t.userId, t.startsAt)],
);

export const bookingLines = pgTable(
  "booking_lines",
  {
    bookingId: uuid("booking_id")
      .notNull()
      .references(() => bookings.id, { onDelete: "cascade" }),
    itemId: integer("item_id")
      .notNull()
      .references(() => inventoryItems.id),
    qty: integer("qty").notNull(),
  },
  (t) => [primaryKey({ columns: [t.bookingId, t.itemId] })],
);

// ── Lost & found (Sprint 10 adds claims, photos, archive job) ────────

export const lostFoundItems = pgTable(
  "lost_found_items",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id").references(() => users.id),
    type: lostFoundType("type").notNull(),
    title: text("title").notNull(),
    description: text("description").notNull(),
    category: text("category").notNull(),
    locationText: text("location_text").notNull(),
    happenedOn: date("happened_on").notNull(),
    status: lostFoundStatus("status").notNull().default("open"),
    createdAt: createdAt(),
  },
  (t) => [index("lost_found_status_idx").on(t.status, t.createdAt)],
);

// ── Announcements & activities ────────────────────────────────────

export const announcements = pgTable(
  "announcements",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    title: text("title").notNull(),
    body: text("body").notNull(),
    category: announcementCategory("category").notNull().default("general"),
    pinned: boolean("pinned").notNull().default(false),
    urgent: boolean("urgent").notNull().default(false),
    imagePath: text("image_path"),
    authorId: uuid("author_id").references(() => users.id),
    publishedAt: timestamp("published_at", { withTimezone: true }).notNull().defaultNow(),
    createdAt: createdAt(),
  },
  (t) => [index("announcements_published_idx").on(t.publishedAt)],
);

export const activities = pgTable(
  "activities",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    title: text("title").notNull(),
    details: text("details").notNull(),
    venue: text("venue").notNull(),
    startsAt: timestamp("starts_at", { withTimezone: true }).notNull(),
    endsAt: timestamp("ends_at", { withTimezone: true }).notNull(),
    imagePath: text("image_path"),
    createdAt: createdAt(),
  },
  (t) => [index("activities_starts_idx").on(t.startsAt)],
);

export const activityReminders = pgTable(
  "activity_reminders",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    activityId: uuid("activity_id")
      .notNull()
      .references(() => activities.id, { onDelete: "cascade" }),
    createdAt: createdAt(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.activityId] })],
);

// ── Notifications (inbox + push outbox) ────────────────────────────

export const notifications = pgTable(
  "notifications",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    type: text("type").notNull(),
    entityType: text("entity_type"),
    entityId: text("entity_id"),
    titleKey: text("title_key").notNull(),
    bodyKey: text("body_key").notNull(),
    params: jsonb("params").$type<Record<string, string>>().notNull().default(sql`'{}'::jsonb`),
    url: text("url"),
    readAt: timestamp("read_at", { withTimezone: true }),
    pushStatus: text("push_status"),
    receiptId: text("receipt_id"),
    createdAt: createdAt(),
  },
  (t) => [
    index("notifications_user_idx").on(t.userId, t.createdAt),
    index("notifications_unread_idx")
      .on(t.userId)
      .where(sql`read_at IS NULL`),
  ],
);

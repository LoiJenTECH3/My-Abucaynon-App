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
  REQUEST_PURPOSE_CODES,
  LOST_FOUND_CATEGORIES,
  LOST_FOUND_STATUSES,
  REPORT_CATEGORY_CODES,
  REPORT_STATUSES,
  REQUEST_STATUSES,
} from "@abucaynon/shared";
import { sql } from "drizzle-orm";
import {
  boolean,
  date,
  doublePrecision,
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
  type AnyPgColumn,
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
export const lostFoundCategory = pgEnum("lost_found_category", LOST_FOUND_CATEGORIES);
export const announcementCategory = pgEnum("announcement_category", ANNOUNCEMENT_CATEGORIES);
export const sex = pgEnum("sex", ["male", "female"]);
export const civilStatus = pgEnum("civil_status", ["single", "married", "widowed", "separated"]);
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
    /** From Clerk (synced by the webhook job). The resident's name lives only in `profiles`. */
    email: text("email"),
    roleId: integer("role_id")
      .notNull()
      .references(() => roles.id),
    verifiedAt: timestamp("verified_at", { withTimezone: true }),
    verifiedBy: uuid("verified_by").references((): AnyPgColumn => users.id),
    /** Set by staff (reports.assign): a flagged user can't send reports. Who and when is in the audit log. */
    flaggedAt: timestamp("flagged_at", { withTimezone: true }),
    flagReason: text("flag_reason"),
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
  // Nullable: profiles saved before it was asked get it on their next document request.
  civilStatus: civilStatus("civil_status"),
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
  /** Display names come from the app's i18n (`documents.<code>`), not the database. */
  code: text("code", { enum: DOCUMENT_TYPE_CODES }).notNull().unique(),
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
    purposeCode: text("purpose_code", { enum: REQUEST_PURPOSE_CODES }).notNull().default("other"),
    /** Free text when purposeCode is "other" (empty otherwise). */
    purpose: text("purpose").notNull(),
    fields: jsonb("fields").notNull().default(sql`'{}'::jsonb`),
    status: requestStatus("status").notNull().default("submitted"),
    /** Idempotency-Key of the create call, so a retried submit returns the same request. */
    idempotencyKey: text("idempotency_key"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index("document_requests_user_idx").on(t.userId, t.createdAt),
    uniqueIndex("document_requests_user_idempotency_uq").on(t.userId, t.idempotencyKey),
    // One open request per document type per resident (SPEC §3A).
    uniqueIndex("document_requests_one_open_uq")
      .on(t.userId, t.documentTypeId)
      .where(sql`status NOT IN ('released', 'rejected')`),
  ],
);

/** Per-year counter behind ABC-YYYY-NNNNNN reference numbers (bumped with UPDATE … RETURNING). */
export const requestRefCounters = pgTable("request_ref_counters", {
  year: integer("year").primaryKey(),
  counter: integer("counter").notNull().default(0),
});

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

/** Up to 2 optional photos of supporting papers per request: PRIVATE ImageKit files (signed URLs only). */
export const requestAttachments = pgTable(
  "request_attachments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    requestId: uuid("request_id")
      .notNull()
      .references(() => documentRequests.id, { onDelete: "cascade" }),
    /** 0 or 1: the slot in the request. */
    position: integer("position").notNull(),
    fileId: text("file_id").notNull().unique(),
    filePath: text("file_path").notNull(),
    sizeBytes: integer("size_bytes"),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("request_attachments_slot_uq").on(t.requestId, t.position)],
);

// ── Reports (Sprint 6–7 add photos, assignments, comments) ───────────

export const committees = pgTable("committees", {
  id: serial("id").primaryKey(),
  name: text("name").notNull().unique(),
  /** Idempotency-Key of the create call, so a retried create returns the same committee. */
  idempotencyKey: text("idempotency_key").unique(),
});

/** Who sits on a committee (officials and Tanod). Reports of its categories are assigned to them. */
export const committeeMembers = pgTable(
  "committee_members",
  {
    committeeId: integer("committee_id")
      .notNull()
      .references(() => committees.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    createdAt: createdAt(),
  },
  (t) => [primaryKey({ columns: [t.committeeId, t.userId] }), index("committee_members_user_idx").on(t.userId)],
);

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
    /** Optional map pin (WGS84). Both set or both null. */
    latitude: doublePrecision("latitude"),
    longitude: doublePrecision("longitude"),
    /** GPS accuracy radius in meters, when the pin came from the phone's location. */
    locationAccuracyM: doublePrecision("location_accuracy_m"),
    hideIdentity: boolean("hide_identity").notNull().default(false),
    status: reportStatus("status").notNull().default("received"),
    /** The official or Tanod handling it (a user whose role holds reports.handle_assigned). */
    assignedTo: uuid("assigned_to").references(() => users.id),
    /** The app's Idempotency-Key: a retried submit returns the same report. */
    idempotencyKey: text("idempotency_key"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index("reports_user_idx").on(t.userId, t.createdAt),
    index("reports_status_idx").on(t.status, t.createdAt),
    index("reports_assigned_idx").on(t.assignedTo, t.status),
    uniqueIndex("reports_user_idempotency_uq").on(t.userId, t.idempotencyKey),
  ],
);

/** Up to 3 photos per report, stored as PRIVATE ImageKit files (signed URLs only). */
export const reportPhotos = pgTable(
  "report_photos",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    reportId: uuid("report_id")
      .notNull()
      .references(() => reports.id, { onDelete: "cascade" }),
    /** 0, 1 or 2: the slot in the report. */
    position: integer("position").notNull(),
    fileId: text("file_id").notNull().unique(),
    filePath: text("file_path").notNull(),
    width: integer("width"),
    height: integer("height"),
    sizeBytes: integer("size_bytes"),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("report_photos_slot_uq").on(t.reportId, t.position)],
);

export const reportStatusHistory = pgTable(
  "report_status_history",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    reportId: uuid("report_id")
      .notNull()
      .references(() => reports.id, { onDelete: "cascade" }),
    fromStatus: reportStatus("from_status"),
    toStatus: reportStatus("to_status").notNull(),
    actorId: uuid("actor_id").references(() => users.id),
    reason: text("reason"),
    createdAt: createdAt(),
  },
  (t) => [index("report_status_history_report_idx").on(t.reportId, t.createdAt)],
);

/** Internal notes on a report: staff, the assigned official and admins only, never the reporter. */
export const reportNotes = pgTable(
  "report_notes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    reportId: uuid("report_id")
      .notNull()
      .references(() => reports.id, { onDelete: "cascade" }),
    authorId: uuid("author_id").references(() => users.id),
    body: text("body").notNull(),
    /** The app's Idempotency-Key: a retried save returns the same note. */
    idempotencyKey: text("idempotency_key"),
    createdAt: createdAt(),
  },
  (t) => [
    index("report_notes_report_idx").on(t.reportId, t.createdAt),
    uniqueIndex("report_notes_author_idempotency_uq").on(t.authorId, t.idempotencyKey),
  ],
);

// ── Bookings ─────────────────────────────────────────────────────────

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
    /** Staff's reason for a rejection, or the label of a staff block. */
    reason: text("reason"),
    /** Set when staff confirm the resident paid at the hall. A paid Pending booking is a
     *  paid reservation waiting for approval; it no longer expires. No amounts are stored
     *  (SPEC §2: no fee fields). */
    paidAt: timestamp("paid_at", { withTimezone: true }),
    paidBy: uuid("paid_by").references(() => users.id),
    /** BOOKING_TERMS_VERSION the resident agreed to when sending the reservation. */
    termsVersion: text("terms_version"),
    startsAt: timestamp("starts_at", { withTimezone: true }).notNull(),
    endsAt: timestamp("ends_at", { withTimezone: true }).notNull(),
    /** Client-sent Idempotency-Key, so a retried create returns the same booking. */
    idempotencyKey: text("idempotency_key"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  // The court exclusion constraint (btree_gist) is in migration 0005, a custom SQL file:
  // Drizzle can't express EXCLUDE constraints.
  (t) => [
    index("bookings_user_idx").on(t.userId, t.startsAt),
    index("bookings_kind_status_idx").on(t.kind, t.status, t.startsAt),
    uniqueIndex("bookings_user_idempotency_uq").on(t.userId, t.idempotencyKey),
  ],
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

/** Staff status changes on a booking (approve, reject, …), written by transitionBooking(). */
export const bookingStatusHistory = pgTable(
  "booking_status_history",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    bookingId: uuid("booking_id")
      .notNull()
      .references(() => bookings.id, { onDelete: "cascade" }),
    fromStatus: bookingStatus("from_status"),
    toStatus: bookingStatus("to_status").notNull(),
    actorId: uuid("actor_id").references(() => users.id),
    reason: text("reason"),
    createdAt: createdAt(),
  },
  (t) => [index("booking_status_history_booking_idx").on(t.bookingId, t.createdAt)],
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
    category: lostFoundCategory("category").notNull(),
    locationText: text("location_text").notNull(),
    happenedOn: date("happened_on").notNull(),
    status: lostFoundStatus("status").notNull().default("open"),
    /** The one optional photo: a PRIVATE ImageKit file, shown through signed URLs. */
    photoFileId: text("photo_file_id").unique(),
    photoPath: text("photo_path"),
    idempotencyKey: text("idempotency_key"),
    createdAt: createdAt(),
  },
  (t) => [
    index("lost_found_status_idx").on(t.status, t.createdAt),
    index("lost_found_user_idx").on(t.userId, t.createdAt),
    uniqueIndex("lost_found_user_idempotency_uq").on(t.userId, t.idempotencyKey),
  ],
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
    /** ImageKit file id, so the image can be replaced or deleted later. */
    imageFileId: text("image_file_id"),
    authorId: uuid("author_id").references(() => users.id),
    /** Set when the urgent push went out to every device (at most once per announcement). */
    broadcastAt: timestamp("broadcast_at", { withTimezone: true }),
    publishedAt: timestamp("published_at", { withTimezone: true }).notNull().defaultNow(),
    idempotencyKey: text("idempotency_key"),
    createdAt: createdAt(),
  },
  (t) => [
    index("announcements_published_idx").on(t.publishedAt),
    uniqueIndex("announcements_author_idempotency_uq").on(t.authorId, t.idempotencyKey),
  ],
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

/** Expo push tokens. A token belongs to whoever registered it last (shared phones). */
export const deviceTokens = pgTable(
  "device_tokens",
  {
    token: text("token").primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    platform: text("platform", { enum: ["ios", "android"] }).notNull(),
    createdAt: createdAt(),
    lastSeenAt: timestamp("last_seen_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("device_tokens_user_idx").on(t.userId)],
);

/** Expo push tickets waiting for their receipt check (receipts expire after 24h). */
export const pushTickets = pgTable(
  "push_tickets",
  {
    id: text("id").primaryKey(),
    token: text("token").notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("push_tickets_created_idx").on(t.createdAt)],
);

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
    /** Push outbox: null = waiting for the dispatcher, then "sending" → "sent" / "no_device" / "failed". */
    pushStatus: text("push_status"),
    receiptId: text("receipt_id"),
    createdAt: createdAt(),
  },
  (t) => [
    index("notifications_user_idx").on(t.userId, t.createdAt),
    index("notifications_unread_idx")
      .on(t.userId)
      .where(sql`read_at IS NULL`),
    index("notifications_push_pending_idx")
      .on(t.createdAt)
      .where(sql`push_status IS NULL`),
  ],
);

import { z } from "zod";

import { BOOKING_STATUSES, REPORT_STATUSES, REQUEST_STATUSES } from "../status";
import { isoDateTime, pageSchema } from "./common";

export const ANNOUNCEMENT_CATEGORIES = ["general", "advisory", "emergency", "health", "events"] as const;
export type AnnouncementCategory = (typeof ANNOUNCEMENT_CATEGORIES)[number];

export const announcementSchema = z.object({
  id: z.uuid(),
  title: z.string(),
  body: z.string(),
  category: z.enum(ANNOUNCEMENT_CATEGORIES),
  pinned: z.boolean(),
  urgent: z.boolean(),
  imageUrl: z.string().nullable(),
  publishedAt: isoDateTime,
});
export type Announcement = z.infer<typeof announcementSchema>;
export const announcementPageSchema = pageSchema(announcementSchema);

export const announcementListQuerySchema = z.object({
  category: z.enum(ANNOUNCEMENT_CATEGORIES).optional(),
  /** Home preview: only pinned or urgent items. */
  highlighted: z
    .enum(["true", "false"])
    .optional()
    .transform((v) => v === "true"),
});

export const activitySchema = z.object({
  id: z.uuid(),
  title: z.string(),
  details: z.string(),
  venue: z.string(),
  startsAt: isoDateTime,
  endsAt: isoDateTime,
  imageUrl: z.string().nullable(),
  /** Whether the signed-in resident turned on "Remind me". */
  remindMe: z.boolean(),
});
export type Activity = z.infer<typeof activitySchema>;
export const activityPageSchema = pageSchema(activitySchema);

export const reminderInputSchema = z.object({ remind: z.boolean() });

export const notificationSchema = z.object({
  id: z.uuid(),
  type: z.string(),
  /** i18n keys plus interpolation params; the app renders them in the user's language. */
  titleKey: z.string(),
  bodyKey: z.string(),
  params: z.record(z.string(), z.string()),
  /** Deep link inside the app, for example `/services/requests/<id>`. */
  url: z.string().nullable(),
  readAt: isoDateTime.nullable(),
  createdAt: isoDateTime,
});
export type AppNotification = z.infer<typeof notificationSchema>;
export const notificationPageSchema = pageSchema(notificationSchema);
export const unreadCountSchema = z.object({ count: z.number().int().min(0) });

export const DOCUMENT_TYPE_CODES = [
  "barangay_clearance",
  "certificate_of_residency",
  "certificate_of_indigency",
] as const;
export type DocumentTypeCode = (typeof DOCUMENT_TYPE_CODES)[number];

export const REPORT_CATEGORY_CODES = [
  "noise",
  "garbage",
  "drainage",
  "street_lights",
  "road_damage",
  "peace_order",
  "stray_animals",
  "others",
] as const;
export type ReportCategoryCode = (typeof REPORT_CATEGORY_CODES)[number];

export const EQUIPMENT_CODES = ["chairs", "tables", "tents"] as const;
export type EquipmentCode = (typeof EQUIPMENT_CODES)[number];

/**
 * One row of the resident's "My Active Items". `subject` is a code the app
 * translates (document type, report category, or "court"/"equipment").
 * Only document requests have a reference number (SPEC §3A).
 */
export const activeItemSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("request"),
    id: z.uuid(),
    referenceNo: z.string(),
    subject: z.enum(DOCUMENT_TYPE_CODES),
    status: z.enum(REQUEST_STATUSES),
    date: isoDateTime,
  }),
  z.object({
    kind: z.literal("report"),
    id: z.uuid(),
    referenceNo: z.null(),
    subject: z.enum(REPORT_CATEGORY_CODES),
    status: z.enum(REPORT_STATUSES),
    date: isoDateTime,
  }),
  z.object({
    kind: z.literal("court_booking"),
    id: z.uuid(),
    referenceNo: z.null(),
    subject: z.literal("court"),
    status: z.enum(BOOKING_STATUSES),
    date: isoDateTime,
    paid: z.boolean(),
  }),
  z.object({
    kind: z.literal("equipment_booking"),
    id: z.uuid(),
    referenceNo: z.null(),
    subject: z.literal("equipment"),
    status: z.enum(BOOKING_STATUSES),
    date: isoDateTime,
    paid: z.boolean(),
  }),
]);
export type ActiveItem = z.infer<typeof activeItemSchema>;
export const activeItemsSchema = z.object({ items: z.array(activeItemSchema) });

export const LOST_FOUND_TYPES = ["lost", "found"] as const;

/** Board row. Never includes the poster's identity or contact details (SPEC §3C). */
export const lostFoundItemSchema = z.object({
  id: z.uuid(),
  type: z.enum(LOST_FOUND_TYPES),
  title: z.string(),
  description: z.string(),
  category: z.string(),
  locationText: z.string(),
  happenedOn: z.string(),
  /** Small signed thumbnail of the post's photo, when it has one. */
  thumbUrl: z.string().nullable(),
  createdAt: isoDateTime,
});
export type LostFoundItem = z.infer<typeof lostFoundItemSchema>;
export const lostFoundPageSchema = pageSchema(lostFoundItemSchema);

/** Staff create/edit form (`POST` / `PATCH /v1/staff/announcements`). */
export const announcementInputSchema = z.object({
  title: z.string().trim().min(1, "validation.required").max(120, "validation.tooLong"),
  body: z.string().trim().min(1, "validation.required").max(4000, "validation.tooLong"),
  category: z.enum(ANNOUNCEMENT_CATEGORIES, "validation.required"),
  pinned: z.boolean().default(false),
  /** Urgent ones are pushed to every phone once, when first saved as urgent. */
  urgent: z.boolean().default(false),
  /** ImageKit file id of a newly uploaded image; null removes the image; omitted keeps it. */
  imageFileId: z.string().min(1).max(200).nullable().optional(),
});
export type AnnouncementInput = z.input<typeof announcementInputSchema>;
export type AnnouncementData = z.output<typeof announcementInputSchema>;

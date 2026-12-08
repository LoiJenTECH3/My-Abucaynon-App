import { z } from "zod";

import { LOST_FOUND_STATUSES } from "../status";
import { isoDateTime, pageSchema } from "./common";
import { LOST_FOUND_TYPES, lostFoundItemSchema } from "./content";

/*
 * Lost & Found posting (SPEC §3C). Verified residents can post 24/7; handover
 * of items always happens at the hall. Posts never show the poster's identity.
 */

export const LOST_FOUND_CATEGORIES = [
  "wallets_ids",
  "phones_gadgets",
  "keys",
  "bags",
  "documents",
  "jewelry",
  "pets",
  "personal_items",
  "others",
] as const;
export type LostFoundCategory = (typeof LOST_FOUND_CATEGORIES)[number];

export const LOST_FOUND_RULES = {
  titleMin: 3,
  titleMax: 80,
  descriptionMin: 10,
  descriptionMax: 500,
  locationMax: 120,
  /** How far back the "date lost/found" may be. */
  maxDaysAgo: 365,
  /** Open posts are archived after this many days (archive job: Sprint 10). */
  archiveAfterDays: 30,
} as const;

const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** New post. `happenedOn` is a Manila calendar date (YYYY-MM-DD), not in the future. */
export const lostFoundCreateSchema = z.object({
  type: z.enum(LOST_FOUND_TYPES, "validation.required"),
  title: z
    .string()
    .trim()
    .min(LOST_FOUND_RULES.titleMin, "validation.required")
    .max(LOST_FOUND_RULES.titleMax, "validation.tooLong"),
  description: z
    .string()
    .trim()
    .min(LOST_FOUND_RULES.descriptionMin, "validation.lostFoundDescriptionShort")
    .max(LOST_FOUND_RULES.descriptionMax, "validation.tooLong"),
  category: z.enum(LOST_FOUND_CATEGORIES, "validation.required"),
  locationText: z
    .string()
    .trim()
    .min(2, "validation.required")
    .max(LOST_FOUND_RULES.locationMax, "validation.tooLong"),
  happenedOn: z.string().regex(DATE, "validation.date"),
});
export type LostFoundCreateInput = z.input<typeof lostFoundCreateSchema>;
export type LostFoundCreateData = z.output<typeof lostFoundCreateSchema>;

/** One of the resident's own posts (any status). */
export const lostFoundMineItemSchema = lostFoundItemSchema.extend({ status: z.enum(LOST_FOUND_STATUSES) });
export type LostFoundMineItem = z.infer<typeof lostFoundMineItemSchema>;
export const lostFoundMinePageSchema = pageSchema(lostFoundMineItemSchema);

export const lostFoundDetailSchema = lostFoundItemSchema.extend({
  status: z.enum(LOST_FOUND_STATUSES),
  /** Short-lived signed URL of the photo (private file); null without a photo or storage. */
  photoUrl: z.string().nullable(),
  isMine: z.boolean(),
  /** True for the poster while the post is Open and has no photo yet. */
  canAddPhoto: z.boolean(),
  archivesAt: isoDateTime.nullable(),
});
export type LostFoundDetail = z.infer<typeof lostFoundDetailSchema>;

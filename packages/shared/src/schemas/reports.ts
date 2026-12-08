import { z } from "zod";

import { PUROK_COUNT } from "../constants";
import { REPORT_STATUSES } from "../status";
import { isoDateTime, pageSchema } from "./common";
import { REPORT_CATEGORY_CODES } from "./content";

/** Report rules (SPEC §3B). The API enforces every one of them. */
export const REPORT_RULES = {
  maxPhotos: 3,
  /** Reports per resident per calendar day (Asia/Manila). */
  dailyLimit: 5,
  descriptionMin: 10,
  descriptionMax: 1000,
  landmarkMax: 120,
  /** Upper bound for one uploaded photo (they are compressed to ~1280px JPEG on the phone). */
  photoMaxBytes: 5 * 1024 * 1024,
  photoMimeTypes: ["image/jpeg", "image/png", "image/webp", "image/heic"],
} as const;

/** The optional map pin. */
export const reportLocationSchema = z.object({
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  /** GPS accuracy in meters, when the pin came from the phone. */
  accuracyM: z.number().nonnegative().max(100_000).nullable().optional(),
});
export type ReportLocation = z.infer<typeof reportLocationSchema>;

/** New report form (resident). Messages are i18n keys. */
export const reportCreateSchema = z.object({
  categoryCode: z.enum(REPORT_CATEGORY_CODES, "validation.required"),
  description: z
    .string()
    .trim()
    .min(REPORT_RULES.descriptionMin, "validation.reportDescriptionShort")
    .max(REPORT_RULES.descriptionMax, "validation.tooLong"),
  purokId: z.number("validation.required").int().min(1).max(PUROK_COUNT, "validation.required"),
  landmark: z
    .string()
    .trim()
    .max(REPORT_RULES.landmarkMax, "validation.tooLong")
    .optional()
    .transform((v) => (v ? v : undefined)),
  hideIdentity: z.boolean().default(false),
  location: reportLocationSchema.nullable().optional(),
});
export type ReportCreateInput = z.input<typeof reportCreateSchema>;
export type ReportCreateData = z.output<typeof reportCreateSchema>;

export const reportPhotoSchema = z.object({
  id: z.uuid(),
  position: z.number().int().min(0).max(REPORT_RULES.maxPhotos - 1),
  /** Short-lived signed URLs (private files). Null when photo storage is not configured. */
  url: z.string().nullable(),
  thumbUrl: z.string().nullable(),
});
export type ReportPhoto = z.infer<typeof reportPhotoSchema>;

export const reportSummarySchema = z.object({
  id: z.uuid(),
  categoryCode: z.enum(REPORT_CATEGORY_CODES),
  status: z.enum(REPORT_STATUSES),
  purokName: z.string(),
  photoCount: z.number().int().nonnegative(),
  hasLocation: z.boolean(),
  createdAt: isoDateTime,
});
export type ReportSummary = z.infer<typeof reportSummarySchema>;
export const reportsPageSchema = pageSchema(reportSummarySchema);

export const reportDetailSchema = reportSummarySchema.extend({
  description: z.string(),
  purokId: z.number().int(),
  landmark: z.string().nullable(),
  hideIdentity: z.boolean(),
  location: reportLocationSchema.nullable(),
  photos: z.array(reportPhotoSchema),
  /** True while photos can still be added (status Received and fewer than 3). */
  canAddPhotos: z.boolean(),
  history: z.array(z.object({ status: z.enum(REPORT_STATUSES), at: isoDateTime })),
});
export type ReportDetail = z.infer<typeof reportDetailSchema>;

/** Short-lived ImageKit upload parameters for ONE photo, issued after the API checks ownership. */
export const photoUploadAuthSchema = z.object({
  uploadUrl: z.string(),
  publicKey: z.string(),
  token: z.string(),
  expire: z.number().int(),
  signature: z.string(),
  folder: z.string(),
  fileName: z.string(),
  position: z.number().int(),
});
export type PhotoUploadAuth = z.infer<typeof photoUploadAuthSchema>;

/** After uploading to ImageKit, the app registers the file; the API verifies it with ImageKit. */
export const photoRegisterSchema = z.object({
  fileId: z.string().min(1).max(200),
  position: z.number().int().min(0).max(REPORT_RULES.maxPhotos - 1),
});
export type PhotoRegisterInput = z.infer<typeof photoRegisterSchema>;

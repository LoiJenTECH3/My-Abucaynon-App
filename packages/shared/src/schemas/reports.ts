import { z } from "zod";

import { PUROK_COUNT } from "../constants";
import { ROLE_KEYS } from "../permissions";
import { REPORT_STATUSES, type ReportStatus } from "../status";
import { isoDateTime, pageQuerySchema, pageSchema } from "./common";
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
  /** `remark`: what staff wrote with the change (public: the reporter sees it). */
  history: z.array(z.object({ status: z.enum(REPORT_STATUSES), at: isoDateTime, remark: z.string().nullable() })),
});
export type ReportDetail = z.infer<typeof reportDetailSchema>;

// ── Staff side (Sprint 7) ───────────────────────────────────────────

/** Received, Assigned and In Progress: the board's default "open" filter. */
export const REPORT_OPEN_STATUSES = ["received", "assigned", "in_progress"] as const satisfies readonly ReportStatus[];

/** `GET /v1/staff/reports`: officials and Tanod get only the reports assigned to them. */
export const staffReportsQuerySchema = pageQuerySchema.extend({
  status: z.enum(["open", ...REPORT_STATUSES]).default("open"),
  categoryCode: z.enum(REPORT_CATEGORY_CODES).optional(),
  purokId: z.coerce.number().int().min(1).max(PUROK_COUNT).optional(),
});
export type StaffReportsQuery = z.output<typeof staffReportsQuerySchema>;

export const staffReportItemSchema = reportSummarySchema.extend({ assigneeName: z.string().nullable() });
export type StaffReportItem = z.infer<typeof staffReportItemSchema>;
export const staffReportsPageSchema = pageSchema(staffReportItemSchema);

export const REPORT_ACTIONS = ["assign", "start", "resolve", "close"] as const;
export type ReportAction = (typeof REPORT_ACTIONS)[number];
export const REPORT_REMARK_MAX = 300;

export const staffReportDetailSchema = reportDetailSchema.extend({
  /** null when the reporter hid their name from this caller (or the account was deleted). */
  reporter: z.object({ id: z.uuid(), name: z.string() }).nullable(),
  assignee: z.object({ id: z.uuid(), name: z.string() }).nullable(),
  /** What this caller may do now; the API checks again on every action. */
  actions: z.array(z.enum(REPORT_ACTIONS)),
  /** Internal notes, oldest first: never shown to the reporter. */
  notes: z.array(z.object({ id: z.uuid(), authorName: z.string().nullable(), body: z.string(), at: isoDateTime })),
  /** Whether the reporter is flagged; null when the caller can't flag (no reports.assign) or the account is gone. */
  reporterFlagged: z.boolean().nullable(),
});
export type StaffReportDetail = z.infer<typeof staffReportDetailSchema>;

/** People a report can be assigned to: users whose role holds reports.handle_assigned. */
export const reportAssigneeSchema = z.object({ id: z.uuid(), name: z.string(), role: z.enum(ROLE_KEYS) });
export type ReportAssignee = z.infer<typeof reportAssigneeSchema>;
export const reportAssigneesSchema = z.array(reportAssigneeSchema);

/**
 * `GET /v1/staff/reports/:id/assignees`: the members of the report category's committee.
 * `fallback` = that committee has no eligible members yet, so everyone eligible is offered.
 */
export const reportAssignOptionsSchema = z.object({
  committeeName: z.string().nullable(),
  fallback: z.boolean(),
  assignees: reportAssigneesSchema,
});
export type ReportAssignOptions = z.infer<typeof reportAssignOptionsSchema>;

/** Super Admin (committees.manage): each committee, the problems it covers, and its members. */
export const committeeSchema = z.object({
  id: z.number().int(),
  name: z.string(),
  categoryCodes: z.array(z.enum(REPORT_CATEGORY_CODES)),
  members: reportAssigneesSchema,
});
export type Committee = z.infer<typeof committeeSchema>;
export const committeesSchema = z.array(committeeSchema);

export const committeeMemberAddSchema = z.object({ userId: z.uuid("validation.required") });

export const COMMITTEE_NAME_MAX = 80;
/** `POST /v1/staff/committees` and `PATCH /v1/staff/committees/:id`. Names are unique. */
export const committeeNameSchema = z.object({
  name: z.string().trim().min(2, "validation.required").max(COMMITTEE_NAME_MAX, "validation.tooLong"),
});
export type CommitteeNameInput = z.input<typeof committeeNameSchema>;

/** `POST /v1/staff/reports/:id/action`. Closing needs a reason (invalid, duplicate, …). */
export const reportActionSchema = z
  .object({
    action: z.enum(REPORT_ACTIONS),
    assigneeId: z.uuid().optional(),
    remark: z
      .string()
      .trim()
      .max(REPORT_REMARK_MAX, "validation.tooLong")
      .optional()
      .transform((v) => (v ? v : undefined)),
  })
  .refine((v) => v.action !== "assign" || Boolean(v.assigneeId), { path: ["assigneeId"], message: "validation.required" })
  .refine((v) => v.action !== "close" || Boolean(v.remark), { path: ["remark"], message: "validation.required" });
export type ReportActionInput = z.input<typeof reportActionSchema>;
export type ReportActionData = z.output<typeof reportActionSchema>;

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

export const REPORT_NOTE_MAX = 1000;

/** `POST /v1/staff/reports/:id/notes` (Idempotency-Key). */
export const reportNoteCreateSchema = z.object({
  body: z.string().trim().min(1, "validation.required").max(REPORT_NOTE_MAX, "validation.tooLong"),
});
export type ReportNoteCreateInput = z.input<typeof reportNoteCreateSchema>;

/**
 * Flag or unflag a user (reports.assign): a flagged user can't send reports.
 * Flagging needs a reason; it stays internal (the user is told only that reporting is paused).
 */
export const flagUserSchema = z
  .object({
    flagged: z.boolean(),
    reason: z
      .string()
      .trim()
      .max(REPORT_REMARK_MAX, "validation.tooLong")
      .optional()
      .transform((v) => (v ? v : undefined)),
  })
  .refine((v) => !v.flagged || Boolean(v.reason), { path: ["reason"], message: "validation.required" });
export type FlagUserInput = z.input<typeof flagUserSchema>;
export type FlagUserData = z.output<typeof flagUserSchema>;

/** `PATCH /v1/staff/report-categories/:code`: which committee a problem type's reports go to. */
export const categoryCommitteeSchema = z.object({ committeeId: z.number("validation.required").int().positive() });

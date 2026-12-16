import { z } from "zod";

import { REQUEST_STATUSES } from "../status";
import { isoDateTime, pageQuerySchema, pageSchema } from "./common";
import { DOCUMENT_TYPE_CODES } from "./content";

/*
 * Document requests (SPEC §3A). Residents can submit 24/7 from the app; only
 * pickup at the hall follows office hours (HALL_HOURS).
 */

/** Why the resident needs the document. "other" asks for a short text. */
export const REQUEST_PURPOSE_CODES = [
  "employment",
  "school",
  "scholarship",
  "loan",
  "medical_assistance",
  "financial_assistance",
  "travel",
  "business",
  "legal",
  "other",
] as const;
export type RequestPurposeCode = (typeof REQUEST_PURPOSE_CODES)[number];

/**
 * One extra field a document type asks for (stored in document_types.required_fields).
 * The app labels it with the i18n key `requests.fields.<key>`; a select's choices
 * with `requests.options.<key>.<option>`.
 */
export const documentFieldSchema = z
  .object({
    key: z.string().regex(/^[a-z][a-z0-9_]{1,40}$/),
    type: z.enum(["text", "number", "select"]),
    required: z.boolean(),
    maxLength: z.number().int().positive().optional(),
    min: z.number().optional(),
    max: z.number().optional(),
    options: z.array(z.string().regex(/^[a-z0-9_]{1,40}$/)).min(2).optional(),
  })
  .refine((f) => f.type !== "select" || f.options !== undefined, { path: ["options"] });
export type DocumentField = z.infer<typeof documentFieldSchema>;

export const INCOME_RANGES = ["none", "below_5000", "from_5000_to_9999", "from_10000_to_14999", "from_15000"] as const;
export const INCOME_SOURCES = [
  "none",
  "farming_fishing",
  "vending",
  "labor",
  "driver",
  "household_help",
  "pension",
  "remittance",
  "other",
] as const;

/**
 * Default extra fields per document type (seeded into the catalog; staff may edit later).
 * Name, birthdate, sex, civil status, purok and address come from the resident's profile, so they are never asked here.
 * shortcut: our proposal from common barangay forms, until the hall confirms its real list (PLAN.md).
 */
export const DEFAULT_DOCUMENT_FIELDS: Record<(typeof DOCUMENT_TYPE_CODES)[number], DocumentField[]> = {
  barangay_clearance: [{ key: "ctc_number", type: "text", required: false, maxLength: 30 }],
  certificate_of_residency: [{ key: "years_of_residency", type: "number", required: true, min: 0, max: 120 }],
  certificate_of_indigency: [
    { key: "household_members", type: "number", required: true, min: 1, max: 30 },
    { key: "income_source", type: "select", required: true, options: [...INCOME_SOURCES] },
    { key: "monthly_income_range", type: "select", required: true, options: [...INCOME_RANGES] },
  ],
};

export const documentTypeSchema = z.object({
  code: z.enum(DOCUMENT_TYPE_CODES),
  fields: z.array(documentFieldSchema),
});
export type DocumentType = z.infer<typeof documentTypeSchema>;
export const documentTypesResponseSchema = z.object({ items: z.array(documentTypeSchema) });

export const REQUEST_RULES = {
  purposeOtherMax: 120,
  textFieldMax: 120,
  /** Optional photos of supporting papers (SPEC §3A), private files. */
  maxAttachments: 2,
  /** Staff note on Needs Info / Rejected. */
  reasonMax: 300,
  /** Goal for Submitted → Ready for Pickup, shown beside the median on the staff dashboard. */
  turnaroundTargetHours: 24,
} as const;

/** New request form. `fields` is checked against the document type's catalog on the server. */
export const requestCreateSchema = z
  .object({
    documentCode: z.enum(DOCUMENT_TYPE_CODES, "validation.required"),
    purposeCode: z.enum(REQUEST_PURPOSE_CODES, "validation.required"),
    purposeOther: z
      .string()
      .trim()
      .max(REQUEST_RULES.purposeOtherMax, "validation.tooLong")
      .optional()
      .transform((v) => (v ? v : undefined)),
    fields: z.record(z.string(), z.union([z.string().trim().max(REQUEST_RULES.textFieldMax), z.number()])).default({}),
  })
  .refine((v) => v.purposeCode !== "other" || Boolean(v.purposeOther), {
    path: ["purposeOther"],
    message: "validation.required",
  });
export type RequestCreateInput = z.input<typeof requestCreateSchema>;
export type RequestCreateData = z.output<typeof requestCreateSchema>;

/**
 * Checks `fields` against a document type's field list. Returns field → i18n
 * error key; an empty object means valid. Unknown keys are reported too.
 */
export function validateDocumentFields(
  defs: DocumentField[],
  fields: Record<string, string | number>,
): Record<string, string> {
  const problems: Record<string, string> = {};
  const known = new Set(defs.map((d) => d.key));
  for (const key of Object.keys(fields)) if (!known.has(key)) problems[key] = "validation.invalid";
  for (const def of defs) {
    const raw = fields[def.key];
    const empty = raw === undefined || raw === "";
    if (empty) {
      if (def.required) problems[def.key] = "validation.required";
      continue;
    }
    if (def.type === "select") {
      if (!def.options?.includes(String(raw))) problems[def.key] = "validation.invalid";
    } else if (def.type === "number") {
      const n = typeof raw === "number" ? raw : Number(raw);
      if (!Number.isFinite(n)) problems[def.key] = "validation.number";
      else if ((def.min !== undefined && n < def.min) || (def.max !== undefined && n > def.max)) {
        problems[def.key] = "validation.numberRange";
      }
    } else if (String(raw).length > (def.maxLength ?? REQUEST_RULES.textFieldMax)) {
      problems[def.key] = "validation.tooLong";
    }
  }
  return problems;
}

export const requestSummarySchema = z.object({
  id: z.uuid(),
  referenceNo: z.string(),
  documentCode: z.enum(DOCUMENT_TYPE_CODES),
  purposeCode: z.enum(REQUEST_PURPOSE_CODES),
  status: z.enum(REQUEST_STATUSES),
  createdAt: isoDateTime,
});
export type RequestSummary = z.infer<typeof requestSummarySchema>;
export const requestsPageSchema = pageSchema(requestSummarySchema);

export const requestDetailSchema = requestSummarySchema.extend({
  purposeOther: z.string().nullable(),
  fields: z.record(z.string(), z.union([z.string(), z.number()])),
  /** Status changes, oldest first. `reason` is set for Needs Info / Rejected. */
  history: z.array(z.object({ status: z.enum(REQUEST_STATUSES), at: isoDateTime, reason: z.string().nullable() })),
  /** Signed URLs (5-minute expiry); null when file storage is off. */
  attachments: z.array(z.object({ id: z.uuid(), position: z.number().int(), url: z.string().nullable(), thumbUrl: z.string().nullable() })),
  canAddAttachments: z.boolean(),
});
export type RequestDetail = z.infer<typeof requestDetailSchema>;

// ── Staff side (Sprint 5) ────────────────────────────────────────────

/** Requests still waiting on the hall or the resident. */
export const REQUEST_OPEN_STATUSES = ["submitted", "under_review", "needs_info", "ready_for_pickup"] as const;

/** Preset reasons staff can pick (the picked text is saved; staff can still edit it). */
export const REQUEST_REASON_PRESETS = {
  needs_info: ["missing_details", "unclear_purpose", "attach_proof"],
  rejected: ["not_resident", "not_eligible", "duplicate", "no_response"],
} as const;

export const staffRequestsQuerySchema = pageQuerySchema.extend({
  /** "open" = every status in REQUEST_OPEN_STATUSES. */
  status: z.enum(["open", ...REQUEST_STATUSES]).default("open"),
  documentCode: z.enum(DOCUMENT_TYPE_CODES).optional(),
  /** A reference number (typed or from a barcode scanner) or words of the resident's name. */
  q: z.string().trim().max(80).optional(),
});

export const staffRequestItemSchema = requestSummarySchema.extend({ residentName: z.string(), purokName: z.string() });
export type StaffRequestItem = z.infer<typeof staffRequestItemSchema>;
export const staffRequestsPageSchema = pageSchema(staffRequestItemSchema);

export const staffRequestDetailSchema = requestDetailSchema.extend({
  resident: z.object({
    id: z.uuid(),
    name: z.string(),
    birthdate: z.string(),
    purokName: z.string(),
    addressLine: z.string(),
    verified: z.boolean(),
  }),
  /** What staff may do next (from REQUEST_TRANSITIONS). */
  nextStatuses: z.array(z.enum(REQUEST_STATUSES)),
});
export type StaffRequestDetail = z.infer<typeof staffRequestDetailSchema>;

export const requestTransitionSchema = z
  .object({
    to: z.enum(REQUEST_STATUSES),
    reason: z
      .string()
      .trim()
      .max(REQUEST_RULES.reasonMax, "validation.tooLong")
      .optional()
      .transform((v) => (v ? v : undefined)),
    /** Release only: staff checked the resident's valid ID at the counter. */
    idChecked: z.boolean().optional(),
  })
  .refine((v) => (v.to !== "needs_info" && v.to !== "rejected") || Boolean(v.reason), {
    path: ["reason"],
    message: "validation.required",
  })
  .refine((v) => v.to !== "released" || v.idChecked === true, { path: ["idChecked"], message: "validation.idCheckRequired" });
export type RequestTransitionInput = z.input<typeof requestTransitionSchema>;
export type RequestTransitionData = z.output<typeof requestTransitionSchema>;

import { z } from "zod";

import { CIVIL_STATUSES, PRIVACY_POLICY_VERSION, PUROK_COUNT, SEXES, SUFFIXES } from "../constants";
import { PERMISSIONS, ROLE_KEYS } from "../permissions";

/*
 * Validation messages are i18n keys (`validation.*`), translated by the app.
 */

export const purokSchema = z.object({ id: z.number().int(), name: z.string() });
export type Purok = z.infer<typeof purokSchema>;
export const puroksResponseSchema = z.object({ items: z.array(purokSchema) });

/** Philippine mobile number: 09XXXXXXXXX or +639XXXXXXXXX. */
export const PH_MOBILE = /^(09|\+639)\d{9}$/;

const name = (max: number) =>
  z
    .string()
    .trim()
    .min(1, "validation.required")
    .max(max, "validation.tooLong")
    .regex(/^[\p{L}\p{M}' .-]+$/u, "validation.nameChars");

const optionalName = (max: number) =>
  z
    .string()
    .trim()
    .max(max, "validation.tooLong")
    .regex(/^[\p{L}\p{M}' .-]*$/u, "validation.nameChars")
    .optional()
    .transform((v) => (v ? v : undefined));

/** YYYY-MM-DD, a real date, in the past, age 0–120. */
export const birthdateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "validation.date")
  .refine((value) => {
    const d = new Date(`${value}T00:00:00Z`);
    return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(value);
  }, "validation.date")
  .refine((value) => {
    const d = new Date(`${value}T00:00:00Z`);
    const now = new Date();
    const oldest = new Date(Date.UTC(now.getUTCFullYear() - 120, 0, 1));
    return d < now && d > oldest;
  }, "validation.birthdateRange");

export const profileInputSchema = z.object({
  firstName: name(80),
  middleName: optionalName(80),
  lastName: name(80),
  suffix: z.enum(SUFFIXES).optional(),
  birthdate: birthdateSchema,
  sex: z.enum(SEXES, "validation.required"),
  civilStatus: z.enum(CIVIL_STATUSES, "validation.required"),
  purokId: z.number("validation.required").int().min(1).max(PUROK_COUNT, "validation.required"),
  addressLine: z.string().trim().min(1, "validation.required").max(160, "validation.tooLong"),
  phone: z
    .string()
    .trim()
    .transform((v) => v.replace(/[\s-]/g, ""))
    .pipe(z.string().regex(PH_MOBILE, "validation.phone")),
});
export type ProfileInput = z.input<typeof profileInputSchema>;
export type ProfileData = z.output<typeof profileInputSchema>;

export const profileSchema = z.object({
  firstName: z.string(),
  middleName: z.string().nullable(),
  lastName: z.string(),
  suffix: z.string().nullable(),
  birthdate: z.string(),
  sex: z.enum(SEXES),
  /** Null for profiles saved before civil status was asked; the app asks for it before a document request. */
  civilStatus: z.enum(CIVIL_STATUSES).nullable(),
  purokId: z.number().int(),
  purokName: z.string(),
  addressLine: z.string(),
  phone: z.string(),
});
export type Profile = z.infer<typeof profileSchema>;

export const consentInputSchema = z.object({
  policyVersion: z.literal(PRIVACY_POLICY_VERSION, "validation.policyVersion"),
  accepted: z.literal(true, "validation.consentRequired"),
});
export type ConsentInput = z.infer<typeof consentInputSchema>;

export const meSchema = z.object({
  id: z.uuid(),
  email: z.string().nullable(),
  locale: z.enum(["en", "fil"]).nullable(),
  role: z.enum(ROLE_KEYS),
  permissions: z.array(z.enum(PERMISSIONS)),
  verified: z.boolean(),
  verifiedAt: z.string().nullable(),
  /** True until the user accepts the current PRIVACY_POLICY_VERSION. */
  consentRequired: z.boolean(),
  policyVersion: z.string(),
  profile: profileSchema.nullable(),
  /** Any staff permission: unlocks the (staff) route group. */
  isStaff: z.boolean(),
});
export type Me = z.infer<typeof meSchema>;

export const localeInputSchema = z.object({ locale: z.enum(["en", "fil"]) });

/** `POST /v1/devices` and `DELETE /v1/devices`: this phone's Expo push token. */
export const deviceTokenSchema = z.object({
  token: z.string().trim().regex(/^Expo(nent)?PushToken\[[^\]]+\]$/, "validation.invalid"),
  platform: z.enum(["ios", "android"]),
});
export type DeviceTokenInput = z.infer<typeof deviceTokenSchema>;

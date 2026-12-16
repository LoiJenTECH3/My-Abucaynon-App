import { z } from "zod";

import { PH_MOBILE } from "./me";

/*
 * Forms for the Clerk custom auth screens (Log In, Sign Up, Forgot Password).
 * Clerk enforces its own password policy too; keep PASSWORD_MIN_LENGTH equal to
 * the minimum set in the Clerk Dashboard (User & authentication → Password).
 * Validation messages are i18n keys (`validation.*`), translated by the app.
 */

export const PASSWORD_MIN_LENGTH = 8;
/** bcrypt-style limit Clerk applies to passwords. */
export const PASSWORD_MAX_LENGTH = 72;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const emailSchema = z
  .string()
  .trim()
  .min(1, "validation.required")
  .max(254, "validation.tooLong")
  .regex(EMAIL_RE, "validation.email");

const passwordSchema = z
  .string()
  .min(PASSWORD_MIN_LENGTH, "validation.passwordShort")
  .max(PASSWORD_MAX_LENGTH, "validation.tooLong");

const mobileSchema = z
  .string()
  .trim()
  .transform((v) => v.replace(/[\s-]/g, ""))
  .pipe(z.string().regex(PH_MOBILE, "validation.phone"));

const fullNameSchema = z
  .string()
  .trim()
  .min(2, "validation.required")
  .max(160, "validation.tooLong")
  .regex(/^[\p{L}\p{M}' .-]+$/u, "validation.nameChars");

export const signInFormSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "validation.required"),
  rememberMe: z.boolean(),
});
export type SignInFormInput = z.input<typeof signInFormSchema>;
export type SignInFormData = z.output<typeof signInFormSchema>;

export const signUpFormSchema = z
  .object({
    fullName: fullNameSchema,
    email: emailSchema,
    mobile: mobileSchema,
    password: passwordSchema,
    confirmPassword: z.string().min(1, "validation.required"),
  })
  .refine((v) => v.password === v.confirmPassword, {
    path: ["confirmPassword"],
    message: "validation.passwordMismatch",
  });
export type SignUpFormInput = z.input<typeof signUpFormSchema>;
export type SignUpFormData = z.output<typeof signUpFormSchema>;

export const forgotPasswordFormSchema = z.object({ email: emailSchema });
export type ForgotPasswordFormInput = z.input<typeof forgotPasswordFormSchema>;

export const newPasswordFormSchema = z
  .object({
    password: passwordSchema,
    confirmPassword: z.string().min(1, "validation.required"),
  })
  .refine((v) => v.password === v.confirmPassword, {
    path: ["confirmPassword"],
    message: "validation.passwordMismatch",
  });
export type NewPasswordFormInput = z.input<typeof newPasswordFormSchema>;

/**
 * Splits "Juan Dela Cruz" into Clerk's first/last name. Filipino surnames often
 * have particles (Dela, De los, San), so those stay with the last name. The
 * resident confirms both parts on the Complete Profile screen anyway.
 */
const SURNAME_PARTICLES = new Set(["de", "del", "dela", "della", "de la", "delos", "de los", "san", "sta.", "sto.", "santa", "santo"]);

export function splitFullName(fullName: string): { firstName: string; lastName: string } {
  const words = fullName.trim().split(/\s+/).filter(Boolean);
  if (words.length <= 1) return { firstName: words[0] ?? "", lastName: "" };
  let start = words.length - 1;
  while (start > 1) {
    const one = words[start - 1]!.toLowerCase();
    const two = start >= 3 ? `${words[start - 2]!.toLowerCase()} ${one}` : "";
    if (two && SURNAME_PARTICLES.has(two)) start -= 2;
    else if (SURNAME_PARTICLES.has(one)) start -= 1;
    else break;
  }
  return { firstName: words.slice(0, start).join(" "), lastName: words.slice(start).join(" ") };
}

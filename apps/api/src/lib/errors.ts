import { ERROR_CODES, type ErrorCode } from "@abucaynon/shared";

/** A domain error the error middleware turns into `{ error: { code, message_key, details? } }`. */
export class AppError extends Error {
  constructor(
    readonly status: number,
    readonly code: ErrorCode,
    readonly messageKey: string,
    readonly details?: unknown,
  ) {
    super(code);
  }
}

export const errors = {
  unauthenticated: () => new AppError(401, ERROR_CODES.UNAUTHENTICATED, "errors.unauthenticated"),
  forbidden: () => new AppError(403, ERROR_CODES.FORBIDDEN, "errors.forbidden"),
  notVerified: () => new AppError(403, ERROR_CODES.NOT_VERIFIED, "errors.notVerified"),
  consentRequired: () => new AppError(403, ERROR_CODES.CONSENT_REQUIRED, "errors.consentRequired"),
  profileRequired: () => new AppError(403, ERROR_CODES.PROFILE_REQUIRED, "errors.profileRequired"),
  civilStatusRequired: () => new AppError(403, ERROR_CODES.PROFILE_REQUIRED, "errors.civilStatusRequired"),
  notFound: () => new AppError(404, ERROR_CODES.NOT_FOUND, "errors.notFound"),
  bookingConflict: (messageKey: string, details?: unknown) =>
    new AppError(409, ERROR_CODES.BOOKING_CONFLICT, messageKey, details),
  conflict: (messageKey: string) => new AppError(409, ERROR_CODES.CONFLICT, messageKey),
  rateLimited: (messageKey: string) => new AppError(429, ERROR_CODES.RATE_LIMITED, messageKey),
  validation: (details: unknown) =>
    new AppError(400, ERROR_CODES.VALIDATION, "errors.validation", details),
};

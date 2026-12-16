import { useUser } from "@clerk/expo";
import { useCallback, useState } from "react";

import { clerkErrorKey } from "@/features/auth/clerk";

/** The Clerk email-address object we are confirming with a code. */
type PendingEmail = NonNullable<ReturnType<typeof useUser>["user"]>["emailAddresses"][number];

export type EmailStep = { status: "ready" } | { status: "code_sent"; email: string };

/** A failed email step. `messageKey` is an i18n key. */
export class EmailStepError extends Error {
  constructor(readonly messageKey: string) {
    super(messageKey);
  }
}

/** Clerk error → i18n key, with the cases that only happen on this screen. */
function emailErrorKey(error: unknown): string {
  if (error instanceof EmailStepError) return error.messageKey;
  const code = (error as { errors?: { code?: string }[] } | null)?.errors?.[0]?.code;
  if (code === "form_identifier_exists") return "profileForm.emailTaken";
  if (code === "session_reverification_required") return "profileForm.emailReverify";
  return clerkErrorKey(error);
}

/**
 * Makes the email typed on Complete Profile the Clerk account's primary email.
 * Clerk owns the address (sign-in, password reset); our API copies it on save.
 *
 * - Already on the account and verified → made primary, ready.
 * - New (or added but never confirmed) → Clerk emails a 6-digit code; after
 *   `confirm(code)` it becomes the primary email.
 *
 * Old addresses stay on the account, so the resident can still log in with them.
 */
export function useAccountEmail() {
  const { user } = useUser();
  const [pending, setPending] = useState<PendingEmail | null>(null);
  const [busy, setBusy] = useState(false);

  const makePrimary = useCallback(
    async (id: string) => {
      if (user && user.primaryEmailAddressId !== id) await user.update({ primaryEmailAddressId: id });
    },
    [user],
  );

  /** Throws EmailStepError on failure. */
  const submit = useCallback(
    async (typed: string): Promise<EmailStep> => {
      if (!user) throw new EmailStepError("authErrors.generic");
      const email = typed.trim().toLowerCase();
      setBusy(true);
      try {
        const existing = user.emailAddresses.find((e) => e.emailAddress.toLowerCase() === email);
        if (existing?.verification.status === "verified") {
          await makePrimary(existing.id);
          setPending(null);
          return { status: "ready" };
        }
        const address = existing ?? (await user.createEmailAddress({ email }));
        await address.prepareVerification({ strategy: "email_code" });
        setPending(address);
        return { status: "code_sent", email };
      } catch (error) {
        throw new EmailStepError(emailErrorKey(error));
      } finally {
        setBusy(false);
      }
    },
    [user, makePrimary],
  );

  /** Checks the emailed code, then makes the address primary. Throws EmailStepError on failure. */
  const confirm = useCallback(
    async (code: string) => {
      if (!pending) throw new EmailStepError("authErrors.generic");
      setBusy(true);
      try {
        const verified = await pending.attemptVerification({ code: code.trim() });
        if (verified.verification.status !== "verified") throw new EmailStepError("authErrors.wrongCode");
        await makePrimary(verified.id);
        await user?.reload();
        setPending(null);
      } catch (error) {
        throw new EmailStepError(emailErrorKey(error));
      } finally {
        setBusy(false);
      }
    },
    [pending, makePrimary, user],
  );

  const resend = useCallback(async () => {
    if (!pending) return;
    setBusy(true);
    try {
      await pending.prepareVerification({ strategy: "email_code" });
    } catch (error) {
      throw new EmailStepError(emailErrorKey(error));
    } finally {
      setBusy(false);
    }
  }, [pending]);

  /** "Use a different email": forget the code step. */
  const cancel = useCallback(() => setPending(null), []);

  return { submit, confirm, resend, cancel, busy, pendingEmail: pending?.emailAddress ?? null };
}

import { REPORT_REMARK_MAX, type FlagUserData } from "@abucaynon/shared";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Text } from "react-native";

import { ConfirmationDialog } from "@/components/ui/ConfirmationDialog";
import { FormField } from "@/components/ui/FormField";
import { errorMessageKey } from "@/lib/api";
import { colors, spacing, typography } from "@/theme";

/**
 * Flag (with an internal reason) or unflag a user. A flagged user can't send
 * reports; they are told only that reporting is paused, never the reason.
 * Mount it only while open, so the reason starts empty each time.
 */
export function FlagDialog({
  flagged,
  loading,
  onSubmit,
  onClose,
}: {
  /** The user's current state: true shows "Unflag". */
  flagged: boolean;
  loading: boolean;
  onSubmit: (input: FlagUserData, done: { onSuccess: () => void; onError: (e: unknown) => void }) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const action = flagged ? "unflag" : "flag";

  return (
    <ConfirmationDialog
      visible
      title={t(`staff.flag.${action}Title`)}
      message={t(`staff.flag.${action}Body`)}
      confirmLabel={t(`staff.flag.${action}`)}
      cancelLabel={t("common.cancel")}
      destructive={!flagged}
      loading={loading}
      confirmDisabled={!flagged && reason.trim() === ""}
      onConfirm={() => {
        setError(null);
        onSubmit(
          { flagged: !flagged, reason: flagged ? undefined : reason.trim() },
          { onSuccess: onClose, onError: (e) => setError(errorMessageKey(e)) },
        );
      }}
      onCancel={onClose}
    >
      {flagged ? null : (
        <FormField
          label={t("staff.flag.reasonLabel")}
          hint={t("staff.flag.reasonHint")}
          placeholder={t("staff.flag.reasonPlaceholder")}
          value={reason}
          onChangeText={setReason}
          multiline
          maxLength={REPORT_REMARK_MAX}
          textAlignVertical="top"
          style={{ minHeight: 88, paddingTop: spacing.sm + 4, paddingBottom: spacing.sm + 4 }}
        />
      )}
      {error ? (
        <Text accessibilityRole="alert" style={[typography.caption, { color: colors.error }]}>
          {t(error)}
        </Text>
      ) : null}
    </ConfirmationDialog>
  );
}

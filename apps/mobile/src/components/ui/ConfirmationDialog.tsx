import type { ReactNode } from "react";
import { Modal, ScrollView, Text, View } from "react-native";

import { colors, radii, spacing, typography } from "@/theme";

import { Button } from "./Button";

/** Accessible confirm/cancel dialog. `destructive` styles the confirm button red; `children` go under the message (e.g. a reason field). */
export function ConfirmationDialog({
  visible,
  title,
  message,
  confirmLabel,
  cancelLabel,
  onConfirm,
  onCancel,
  destructive = false,
  loading = false,
  confirmDisabled = false,
  children,
}: {
  visible: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
  destructive?: boolean;
  loading?: boolean;
  confirmDisabled?: boolean;
  children?: ReactNode;
}) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel} statusBarTranslucent>
      <View
        style={{
          flex: 1,
          backgroundColor: "rgba(11,20,104,0.45)",
          justifyContent: "center",
          padding: spacing.lg,
        }}
      >
        <ScrollView
          accessibilityViewIsModal
          style={{ flexGrow: 0 }}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ backgroundColor: colors.background, borderRadius: radii.lg, padding: spacing.lg, gap: spacing.md }}
        >
          <Text accessibilityRole="header" style={[typography.title, { fontSize: 22, color: colors.navy }]}>
            {title}
          </Text>
          <Text style={[typography.body, { color: colors["text-primary"] }]}>{message}</Text>
          {children}
          <Button
            label={confirmLabel}
            variant={destructive ? "danger" : "primary"}
            loading={loading}
            disabled={confirmDisabled}
            onPress={onConfirm}
          />
          <Button label={cancelLabel} variant="text" disabled={loading} onPress={onCancel} />
        </ScrollView>
      </View>
    </Modal>
  );
}

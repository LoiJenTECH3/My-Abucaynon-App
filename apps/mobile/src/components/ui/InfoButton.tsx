import { LinearGradient } from "expo-linear-gradient";
import { Stack } from "expo-router";
import { Info } from "lucide-react-native";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Modal, Pressable, ScrollView, Text, View } from "react-native";

import { colors, radii, spacing, typography } from "@/theme";
import { cardFace, cardFacePressed } from "@/theme/elevation";

import { Button } from "./Button";

/**
 * A small "i" that opens a short explanation in a sheet. Used in place of
 * on-screen hints and intro paragraphs so screens stay short; the label is
 * spoken ("More info: <title>") and the hit area is 48dp.
 */
export function InfoButton({ title, body, color = colors.primary }: { title: string; body: string; color?: string }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t("common.moreInfo", { topic: title })}
        onPress={() => setOpen(true)}
        hitSlop={8}
        cssInterop={false}
        style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center" }}
      >
        {({ pressed }) => (
          // A small raised button: beveled white face, soft shadow; it sinks when pressed.
          <View
            style={{
              width: 32,
              height: 32,
              borderRadius: 16,
              shadowColor: "#1B2E5A",
              shadowOpacity: pressed ? 0.06 : 0.16,
              shadowRadius: pressed ? 2 : 5,
              shadowOffset: { width: 0, height: pressed ? 1 : 3 },
              elevation: pressed ? 1 : 3,
              transform: [{ translateY: pressed ? 1 : 0 }],
            }}
          >
            <LinearGradient
              colors={pressed ? cardFacePressed : cardFace}
              style={{
                flex: 1,
                borderRadius: 16,
                alignItems: "center",
                justifyContent: "center",
                borderWidth: 1,
                borderTopColor: "#FFFFFF",
                borderLeftColor: "#E3E9F3",
                borderRightColor: "#E3E9F3",
                borderBottomColor: "#C3CFE2",
                borderBottomWidth: pressed ? 1 : 1.5,
              }}
            >
              <Info size={18} color={color} strokeWidth={2.5} />
            </LinearGradient>
          </View>
        )}
      </Pressable>
      <InfoSheet visible={open} title={title} body={body} onClose={() => setOpen(false)} />
    </>
  );
}

/** The sheet the "i" opens: title, the explanation, and one "Got it" button. */
function InfoSheet({ visible, title, body, onClose }: { visible: boolean; title: string; body: string; onClose: () => void }) {
  const { t } = useTranslation();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t("common.close")}
        onPress={onClose}
        cssInterop={false}
        style={{ flex: 1, backgroundColor: "rgba(11,20,104,0.35)", justifyContent: "flex-end" }}
      >
        {/* Stops taps on the sheet from closing it. */}
        <Pressable accessible={false} onPress={() => undefined} cssInterop={false}>
          <ScrollView
            accessibilityViewIsModal
            style={{ flexGrow: 0, maxHeight: 520 }}
            contentContainerStyle={{
              backgroundColor: colors.background,
              borderTopLeftRadius: radii.lg + 8,
              borderTopRightRadius: radii.lg + 8,
              padding: spacing.lg,
              paddingBottom: spacing.xl,
              gap: spacing.md,
            }}
          >
            <View style={{ alignSelf: "center", width: 40, height: 4, borderRadius: 2, backgroundColor: colors.border }} />
            <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm }}>
              <View
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 18,
                  backgroundColor: colors["primary-surface"],
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Info size={20} color={colors.primary} strokeWidth={2.25} />
              </View>
              <Text accessibilityRole="header" style={[typography.sectionTitle, { color: colors.navy, flex: 1 }]}>
                {title}
              </Text>
            </View>
            <Text style={[typography.body, { color: colors["text-primary"] }]}>{body}</Text>
            <Button label={t("common.gotIt")} onPress={onClose} />
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

/** Puts the "i" in this screen's native header (top right), for the screen's intro text. */
export function HeaderInfo({ title, body }: { title: string; body: string }) {
  return <Stack.Screen options={{ headerRight: () => <InfoButton title={title} body={body} /> }} />;
}

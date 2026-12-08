import { router, type Href } from "expo-router";
import { ArrowLeft } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { Pressable } from "react-native";

import { colors } from "@/theme";

/**
 * Goes back; with no history, goes to `fallback` (default: Welcome), or calls
 * `onNoHistory` instead when the screen needs to decide (e.g. ask first).
 */
export function BackButton({ fallback = "/welcome", onNoHistory }: { fallback?: Href; onNoHistory?: () => void } = {}) {
  const { t } = useTranslation();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t("common.back")}
      hitSlop={8}
      onPress={() => (router.canGoBack() ? router.back() : onNoHistory ? onNoHistory() : router.replace(fallback))}
      className="-ml-[11px] mt-2 h-12 w-12 items-center justify-center"
    >
      <ArrowLeft size={30} color={colors.ink} strokeWidth={2.4} />
    </Pressable>
  );
}

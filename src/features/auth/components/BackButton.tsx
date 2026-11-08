import { router } from "expo-router";
import { ArrowLeft } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { Pressable } from "react-native";

import { colors } from "@/theme";

export function BackButton() {
  const { t } = useTranslation();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t("common.back")}
      hitSlop={8}
      onPress={() => (router.canGoBack() ? router.back() : router.replace("/welcome"))}
      className="-ml-[11px] mt-2 h-12 w-12 items-center justify-center"
    >
      <ArrowLeft size={30} color={colors.ink} strokeWidth={2.4} />
    </Pressable>
  );
}

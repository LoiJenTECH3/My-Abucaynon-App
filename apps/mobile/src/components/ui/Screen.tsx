import { StatusBar } from "expo-status-bar";
import type { ReactNode } from "react";
import { RefreshControl, ScrollView, View, type ViewStyle } from "react-native";
import { SafeAreaView, type Edge } from "react-native-safe-area-context";

import { colors, spacing } from "@/theme";

type Props = {
  children: ReactNode;
  /** Pull-to-refresh. */
  onRefresh?: () => void;
  refreshing?: boolean;
  /** Tab screens leave the bottom edge to the native tab bar. */
  edges?: Edge[];
  scroll?: boolean;
  contentStyle?: ViewStyle;
  /** Pass "transparent" to show a gradient drawn behind the screen. */
  background?: string;
};

/** Safe-area page with the app background, optional scroll and pull-to-refresh. */
export function Screen({
  children,
  onRefresh,
  refreshing = false,
  edges = ["top"],
  scroll = true,
  contentStyle,
  background = colors.surface,
}: Props) {
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: background }} edges={edges}>
      <StatusBar style="dark" />
      {scroll ? (
        <ScrollView
          contentContainerStyle={[
            { paddingHorizontal: spacing.screenX, paddingTop: spacing.md, paddingBottom: spacing.xl, gap: spacing.md },
            contentStyle,
          ]}
          refreshControl={
            onRefresh ? (
              <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} colors={[colors.primary]} />
            ) : undefined
          }
          keyboardShouldPersistTaps="handled"
        >
          {children}
        </ScrollView>
      ) : (
        <View style={[{ flex: 1 }, contentStyle]}>{children}</View>
      )}
    </SafeAreaView>
  );
}

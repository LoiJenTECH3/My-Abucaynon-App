import { LinearGradient } from "expo-linear-gradient";
import { StatusBar } from "expo-status-bar";
import type { ReactNode } from "react";
import { RefreshControl, ScrollView, View, type ViewStyle } from "react-native";
import { SafeAreaView, type Edge } from "react-native-safe-area-context";

import { useSideGutters } from "@/lib/layout";
import { colors, spacing } from "@/theme";
import { screenBackdrop } from "@/theme/elevation";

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

/**
 * Safe-area page with optional scroll and pull-to-refresh. By default it sits on a
 * green gradient backdrop so the raised white cards stand out; pass `background`
 * for a flat color (or "transparent" to show a gradient drawn behind the screen).
 */
export function Screen({
  children,
  onRefresh,
  refreshing = false,
  edges = ["top"],
  scroll = true,
  contentStyle,
  background,
}: Props) {
  const gutters = useSideGutters();
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: background ?? colors.surface }} edges={edges}>
      {background === undefined ? (
        <LinearGradient
          pointerEvents="none"
          colors={screenBackdrop}
          locations={[0, 0.35, 1]}
          style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }}
        />
      ) : null}
      <StatusBar style="dark" />
      {scroll ? (
        <ScrollView
        // iOS: inset the content above the floating native tab bar so the last rows
        // can scroll clear of it (Android already lays out content above the bar).
        contentInsetAdjustmentBehavior="automatic"
          contentContainerStyle={[
            { ...gutters, paddingTop: spacing.md, paddingBottom: spacing.xl, gap: spacing.md },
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
        <View style={[{ flex: 1, ...gutters, paddingLeft: gutters.paddingLeft - spacing.screenX, paddingRight: gutters.paddingRight - spacing.screenX }, contentStyle]}>
          {children}
        </View>
      )}
    </SafeAreaView>
  );
}

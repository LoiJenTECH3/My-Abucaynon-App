import type { Stack } from "expo-router";
import type { ComponentProps } from "react";

import { colors, fontFamily } from "@/theme";

/** Expo Router's native-stack screen options (the object form, not the function form). */
type StackOptions = Exclude<NonNullable<ComponentProps<typeof Stack>["screenOptions"]>, (...args: never[]) => unknown>;

/**
 * Header options for every stack that shows a native header (Services, Profile, Staff).
 * The header is opaque white with a centered title and a hairline shadow. Giving it a
 * background matters: on iOS 26 a header without one is see-through and floats over
 * the content, so text scrolls under it. With a background, screens start below it.
 */
export const stackHeaderOptions: StackOptions = {
  headerTintColor: colors.primary,
  headerTitleStyle: { fontFamily: fontFamily.poppinsSemiBold, fontSize: 18, color: colors.navy },
  headerTitleAlign: "center",
  headerStyle: { backgroundColor: colors.background },
  headerShadowVisible: true,
  headerTransparent: false,
  headerBackButtonDisplayMode: "minimal",
  contentStyle: { backgroundColor: colors.surface },
};

import { LinearGradient } from "expo-linear-gradient";
import { StatusBar } from "expo-status-bar";
import type { ReactNode } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { useResponsive } from "@/lib/responsive";
import { gradients } from "@/theme";

import { BackButton } from "./BackButton";

type Props = {
  children: ReactNode;
  showBack?: boolean;
  /** Trailing content after the main column (e.g. "Don't have an account?"). */
  footer?: ReactNode;
};

/** Side padding of the auth column (from the mockups). */
export const AUTH_GUTTER = 19;

/** Light bluish-white canvas shared by every auth screen (except Splash). */
export function AuthScreen({ children, showBack = false, footer }: Props) {
  const { contentWidth } = useResponsive();
  return (
    <View className="flex-1">
      <StatusBar style="dark" />
      <LinearGradient
        colors={gradients.screen}
        locations={[0, 0.45, 1]}
        start={{ x: 0, y: 0 }}
        end={{ x: 0.4, y: 1 }}
        style={{ position: "absolute", inset: 0 }}
      />
      <SafeAreaView className="flex-1" edges={["top", "bottom"]}>
        <KeyboardAvoidingView
          className="flex-1"
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <ScrollView
            // Centered column: full width on phones, capped on foldables/iPad/web.
            contentContainerStyle={{
              flexGrow: 1,
              width: contentWidth,
              alignSelf: "center",
              paddingHorizontal: AUTH_GUTTER,
              paddingBottom: 16,
            }}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {showBack ? <BackButton /> : null}
            {children}
            {footer}
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </View>
  );
}

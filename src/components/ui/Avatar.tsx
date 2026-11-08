import { Text, View } from "react-native";

import { colors, fontFamily } from "@/theme";

/** Builds up to two initials from a name, falling back to the first letter of an email. */
export function initialsFrom(name: string | null | undefined, email: string): string {
  const parts = (name ?? "").trim().split(/\s+/).filter(Boolean);
  if (parts.length > 0) {
    return parts
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() ?? "")
      .join("");
  }
  return email.charAt(0).toUpperCase() || "?";
}

/** Circle with white initials on Primary Light (design system: Avatar). Decorative. */
export function Avatar({ initials, size = 56 }: { initials: string; size?: number }) {
  return (
    <View
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: colors["primary-light"],
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Text style={{ color: "#FFFFFF", fontFamily: fontFamily.poppinsSemiBold, fontSize: size * 0.38 }}>
        {initials}
      </Text>
    </View>
  );
}

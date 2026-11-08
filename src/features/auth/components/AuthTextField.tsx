import type { LucideIcon } from "lucide-react-native";
import { Eye, EyeOff } from "lucide-react-native";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, TextInput, View, type TextInputProps } from "react-native";

import { colors, fontFamily } from "@/theme";

type Props = Omit<TextInputProps, "placeholder" | "secureTextEntry"> & {
  label: string;
  icon: LucideIcon;
  /** Lucide's padlock sits smaller in its box than the envelope/user glyphs, so locks pass 32. */
  iconSize?: number;
  secure?: boolean;
  className?: string;
  height?: number;
};

/** Rounded white input with a leading icon; the label doubles as the placeholder like the mockup. */
export function AuthTextField({ label, icon: Icon, iconSize = 28, secure = false, className, height = 58, ...inputProps }: Props) {
  const { t } = useTranslation();
  const [hidden, setHidden] = useState(secure);
  const [focused, setFocused] = useState(false);

  return (
    <View
      className={`flex-row items-center rounded-[18px] border-2 bg-white pl-[20px] pr-[6px] ${className ?? ""}`}
      style={{
        height,
        borderColor: focused ? colors["primary-light"] : colors["field-border"],
        shadowColor: "#2A4D8F",
        shadowOpacity: 0.12,
        shadowRadius: 6,
        shadowOffset: { width: 0, height: 2 },
        elevation: 2,
      }}
    >
      <Icon size={iconSize} color={colors.ink} strokeWidth={2} />
      <TextInput
        accessibilityLabel={label}
        placeholder={label}
        placeholderTextColor={colors.ink}
        secureTextEntry={hidden}
        onFocus={(e) => {
          setFocused(true);
          inputProps.onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          inputProps.onBlur?.(e);
        }}
        className="ml-[27px] h-full flex-1 text-[19.5px] text-ink"
        style={{ fontFamily: fontFamily.interMedium, outlineStyle: "none" } as object}
        {...inputProps}
      />
      {secure ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={hidden ? t("common.showPassword") : t("common.hidePassword")}
          onPress={() => setHidden((h) => !h)}
          className="h-12 w-12 items-center justify-center"
        >
          {hidden ? (
            <EyeOff size={28} color={colors.ink} strokeWidth={2.1} />
          ) : (
            <Eye size={28} color={colors.ink} strokeWidth={2.1} />
          )}
        </Pressable>
      ) : null}
    </View>
  );
}

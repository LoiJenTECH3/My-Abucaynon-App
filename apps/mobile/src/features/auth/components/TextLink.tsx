import { Text, type TextProps } from "react-native";

type Props = TextProps & { label: string; className?: string };

/** Underlined blue link text (nest inside a <Text> for inline use, or use alone). */
export function TextLink({ label, className, ...rest }: Props) {
  return (
    <Text
      accessibilityRole="link"
      suppressHighlighting
      className={`font-inter-bold text-link underline ${className ?? ""}`}
      {...rest}
    >
      {label}
    </Text>
  );
}

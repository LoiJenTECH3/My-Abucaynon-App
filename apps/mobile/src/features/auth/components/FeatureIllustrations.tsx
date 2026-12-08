import { LinearGradient } from "expo-linear-gradient";
import {
  Bell,
  CalendarCheck,
  CircleCheck,
  Clock,
  FileText,
  type LucideIcon,
  MapPin,
  Megaphone,
  PartyPopper,
  Search,
  TriangleAlert,
} from "lucide-react-native";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Text, type TextStyle, View } from "react-native";

import { colors, fontFamily, gradients } from "@/theme";

/*
 * Code-drawn feature illustrations for the Welcome carousel (slides 2 and 3).
 * They match the family artwork's style: a soft blue blob, a phone mockup and
 * floating icon badges. Drawn with Views so they stay sharp at any size.
 * Swap for final artwork (PNG in assets/images/auth) when it's available.
 *
 * Everything is laid out on a 393×370 base and scaled to the given width.
 */
const BASE_W = 393;
/** Same shape as welcome-family.png (1210×1140) so every slide is the same height. */
export const ILLUSTRATION_RATIO = 1210 / 1140;

/** Demo reference number shown on the mock document screen. */
const DEMO_REF = "ABC-2026-000123";

const BLUE = colors["primary-light"] ?? "#1976D2";
const RED = colors.error ?? "#D32F2F";
const YELLOW = colors["accent-dark"] ?? "#FFA000";
const GREEN = colors.success ?? "#2E7D32";
const NAVY = colors.navy ?? "#0B1468";
const MUTED = colors["text-secondary"] ?? "#6B7280";

type IllustrationProps = { width: number };

function useScale(width: number) {
  const s = width / BASE_W;
  return {
    s,
    height: width / ILLUSTRATION_RATIO,
    /** Fixed-size text: the illustration is a picture, so it doesn't follow font scaling. */
    text: (size: number, family: string, color: string): TextStyle => ({
      fontSize: size * s,
      lineHeight: size * s * 1.3,
      fontFamily: family,
      color,
    }),
  };
}

/** Light blue blob and sparkle dots behind the phone. */
function Backdrop({ s }: { s: number }) {
  const dot = (x: number, y: number, d: number) => (
    <View
      style={{
        position: "absolute",
        left: x * s,
        top: y * s,
        width: d * s,
        height: d * s,
        borderRadius: (d * s) / 2,
        backgroundColor: "#C9E1FB",
      }}
    />
  );
  return (
    <>
      <View
        style={{
          position: "absolute",
          left: 36 * s,
          top: 28 * s,
          width: 320 * s,
          height: 320 * s,
          borderRadius: 160 * s,
          backgroundColor: "#DCEBFD",
        }}
      />
      {dot(30, 40, 22)}
      {dot(345, 60, 14)}
      {dot(352, 300, 20)}
      {dot(22, 320, 12)}
    </>
  );
}

/** Phone frame with a white screen; children render inside the screen. */
function Phone({ s, children }: { s: number; children: ReactNode }) {
  const w = 178 * s;
  const h = 318 * s;
  return (
    <View
      style={{
        position: "absolute",
        left: (BASE_W * s - w) / 2,
        top: 30 * s,
        width: w,
        height: h,
        borderRadius: 30 * s,
        backgroundColor: "#141B2D",
        padding: 6 * s,
        shadowColor: "#0B1468",
        shadowOpacity: 0.25,
        shadowRadius: 14 * s,
        shadowOffset: { width: 0, height: 8 * s },
        elevation: 8,
      }}
    >
      <View style={{ flex: 1, borderRadius: 24 * s, backgroundColor: "#FFFFFF", overflow: "hidden" }}>
        {children}
      </View>
    </View>
  );
}

/** Round white badge with a tinted icon, floating around the phone. */
function Badge({
  s,
  x,
  y,
  Icon,
  color,
  tint,
}: {
  s: number;
  x: number;
  y: number;
  Icon: LucideIcon;
  color: string;
  tint: string;
}) {
  const d = 58 * s;
  return (
    <View
      style={{
        position: "absolute",
        left: x * s,
        top: y * s,
        width: d,
        height: d,
        borderRadius: d / 2,
        backgroundColor: "#FFFFFF",
        alignItems: "center",
        justifyContent: "center",
        shadowColor: "#0B1468",
        shadowOpacity: 0.15,
        shadowRadius: 8 * s,
        shadowOffset: { width: 0, height: 4 * s },
        elevation: 4,
      }}
    >
      <View
        style={{
          width: d - 12 * s,
          height: d - 12 * s,
          borderRadius: (d - 12 * s) / 2,
          backgroundColor: tint,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Icon size={24 * s} color={color} strokeWidth={2.3} />
      </View>
    </View>
  );
}

/** Blue header strip at the top of the mock phone screen. */
function ScreenHeader({ s, title }: { s: number; title: string }) {
  return (
    <LinearGradient
      colors={gradients.button}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={{ paddingTop: 22 * s, paddingBottom: 10 * s, paddingHorizontal: 12 * s }}
    >
      <Text
        allowFontScaling={false}
        numberOfLines={1}
        style={{ fontSize: 12.5 * s, fontFamily: fontFamily.poppinsSemiBold, color: "#FFFFFF" }}
      >
        {title}
      </Text>
    </LinearGradient>
  );
}

/** Slide 2: request barangay documents and track them until pickup. */
export function DocumentsIllustration({ width }: IllustrationProps) {
  const { t } = useTranslation();
  const { s, height, text } = useScale(width);

  const steps: { label: string; state: "done" | "current" | "todo" }[] = [
    { label: t("welcome.slides.documents.submitted"), state: "done" },
    { label: t("welcome.slides.documents.review"), state: "done" },
    { label: t("welcome.slides.documents.ready"), state: "current" },
    { label: t("welcome.slides.documents.released"), state: "todo" },
  ];

  return (
    <View style={{ width, height }}>
      <Backdrop s={s} />
      <Phone s={s}>
        <ScreenHeader s={s} title={t("welcome.slides.documents.screenTitle")} />
        <View style={{ padding: 12 * s, gap: 8 * s }}>
          <Text allowFontScaling={false} style={text(11, fontFamily.inter, MUTED)}>
            {t("welcome.slides.documents.docName")}
          </Text>
          <Text allowFontScaling={false} style={text(13.5, fontFamily.poppinsBold, NAVY)}>
            {DEMO_REF}
          </Text>
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              alignSelf: "flex-start",
              gap: 5 * s,
              paddingVertical: 4 * s,
              paddingHorizontal: 9 * s,
              borderRadius: 999,
              backgroundColor: colors["success-surface"] ?? "#E8F5E9",
            }}
          >
            <CircleCheck size={13 * s} color={GREEN} strokeWidth={2.6} />
            <Text allowFontScaling={false} style={text(10.5, fontFamily.interSemiBold, GREEN)}>
              {t("welcome.slides.documents.ready")}
            </Text>
          </View>

          <View style={{ marginTop: 4 * s, gap: 9 * s }}>
            {steps.map((step) => (
              <View key={step.label} style={{ flexDirection: "row", alignItems: "center", gap: 8 * s }}>
                <View
                  style={{
                    width: 15 * s,
                    height: 15 * s,
                    borderRadius: 8 * s,
                    alignItems: "center",
                    justifyContent: "center",
                    backgroundColor:
                      step.state === "done" ? GREEN : step.state === "current" ? BLUE : "#FFFFFF",
                    borderWidth: step.state === "todo" ? 2 * s : 0,
                    borderColor: "#C4D1E4",
                  }}
                >
                  {step.state === "done" ? (
                    <CircleCheck size={15 * s} color="#FFFFFF" strokeWidth={2.6} />
                  ) : null}
                </View>
                <Text
                  allowFontScaling={false}
                  style={text(
                    11,
                    step.state === "todo" ? fontFamily.inter : fontFamily.interSemiBold,
                    step.state === "todo" ? MUTED : NAVY,
                  )}
                >
                  {step.label}
                </Text>
              </View>
            ))}
          </View>
        </View>
      </Phone>
      <Badge s={s} x={30} y={78} Icon={FileText} color={BLUE} tint="#E8F0FC" />
      <Badge s={s} x={306} y={150} Icon={Clock} color={YELLOW} tint="#FFF4D6" />
      <Badge s={s} x={40} y={238} Icon={CircleCheck} color={GREEN} tint="#E8F5E9" />
    </View>
  );
}

/** Slide 3: report problems, book the court/equipment, lost & found, activities. */
export function ServicesIllustration({ width }: IllustrationProps) {
  const { t } = useTranslation();
  const { s, height, text } = useScale(width);

  const tiles: { label: string; Icon: LucideIcon; color: string; tint: string }[] = [
    { label: t("welcome.slides.services.report"), Icon: TriangleAlert, color: RED, tint: "#FDECEA" },
    { label: t("welcome.slides.services.booking"), Icon: CalendarCheck, color: BLUE, tint: "#E8F0FC" },
    { label: t("welcome.slides.services.lostFound"), Icon: Search, color: YELLOW, tint: "#FFF4D6" },
    { label: t("welcome.slides.services.activities"), Icon: PartyPopper, color: GREEN, tint: "#E8F5E9" },
  ];

  return (
    <View style={{ width, height }}>
      <Backdrop s={s} />
      <Phone s={s}>
        <ScreenHeader s={s} title={t("welcome.slides.services.screenTitle")} />
        <View style={{ padding: 10 * s, gap: 8 * s }}>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 * s }}>
            {tiles.map(({ label, Icon, color, tint }) => (
              <View
                key={label}
                style={{
                  width: 72 * s,
                  height: 72 * s,
                  borderRadius: 14 * s,
                  backgroundColor: tint,
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 4 * s,
                  paddingHorizontal: 3 * s,
                }}
              >
                <Icon size={24 * s} color={color} strokeWidth={2.3} />
                <Text
                  allowFontScaling={false}
                  numberOfLines={2}
                  style={[text(9, fontFamily.interSemiBold, NAVY), { textAlign: "center" }]}
                >
                  {label}
                </Text>
              </View>
            ))}
          </View>

          {/* Notification card */}
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 7 * s,
              padding: 8 * s,
              borderRadius: 12 * s,
              borderWidth: 1,
              borderColor: colors.border ?? "#E0E6F2",
              backgroundColor: colors.surface ?? "#F5F9FF",
            }}
          >
            <View
              style={{
                width: 26 * s,
                height: 26 * s,
                borderRadius: 13 * s,
                backgroundColor: "#E8F5E9",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <CalendarCheck size={14 * s} color={GREEN} strokeWidth={2.4} />
            </View>
            <View style={{ flex: 1 }}>
              <Text allowFontScaling={false} numberOfLines={1} style={text(10, fontFamily.interSemiBold, NAVY)}>
                {t("welcome.slides.services.notifTitle")}
              </Text>
              <Text allowFontScaling={false} numberOfLines={1} style={text(9, fontFamily.inter, MUTED)}>
                {t("welcome.slides.services.notifBody")}
              </Text>
            </View>
          </View>
        </View>
      </Phone>
      <Badge s={s} x={32} y={84} Icon={MapPin} color={RED} tint="#FDECEA" />
      <Badge s={s} x={304} y={130} Icon={Bell} color={YELLOW} tint="#FFF4D6" />
      <Badge s={s} x={38} y={244} Icon={Megaphone} color={BLUE} tint="#E8F0FC" />
    </View>
  );
}

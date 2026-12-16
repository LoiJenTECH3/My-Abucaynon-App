import type { ReportLocation } from "@abucaynon/shared";
import * as Location from "expo-location";
import { LocateFixed, MapPinned, X } from "lucide-react-native";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Linking, Text, View } from "react-native";

import { Button } from "@/components/ui/Button";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { colors, radii, spacing, typography } from "@/theme";

import { MAPS_AVAILABLE, ReportMap } from "./ReportMap";

/**
 * Where "Pick on the map" starts when there is no GPS fix: central Tacloban City,
 * near Brgy. Abucay. Residents then drag the pin to the exact spot.
 * TODO(team): replace with the barangay hall's surveyed coordinates.
 */
const BARANGAY_MAP_CENTER: ReportLocation = { latitude: 11.2443, longitude: 125.0039, accuracyM: null };

const GPS_TIMEOUT_MS = 15_000;

type Notice = "denied" | "blocked" | "servicesOff" | "failed" | null;

/** Current position, or the last known one when a fresh fix takes too long. */
async function readPosition(): Promise<Location.LocationObject | null> {
  const fresh = Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High }).catch(() => null);
  const timeout = new Promise<null>((resolve) => setTimeout(() => resolve(null), GPS_TIMEOUT_MS));
  return (await Promise.race([fresh, timeout])) ?? (await Location.getLastKnownPositionAsync().catch(() => null));
}

/**
 * Optional map pin (the report's geotag): GPS, a photo's location, or picked on
 * the map. The resident can always fine-tune it by dragging the pin.
 */
export function LocationPicker({
  value,
  onChange,
  fromPhoto,
}: {
  value: ReportLocation | null;
  onChange: (value: ReportLocation | null) => void;
  /** True when the current pin came from a photo's EXIF location. */
  fromPhoto?: boolean;
}) {
  const { t } = useTranslation();
  const [locating, setLocating] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);

  const locateMe = async () => {
    setNotice(null);
    setLocating(true);
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (!permission.granted) return setNotice(permission.canAskAgain ? "denied" : "blocked");
      if (!(await Location.hasServicesEnabledAsync())) return setNotice("servicesOff");
      const position = await readPosition();
      if (!position) return setNotice("failed");
      const accuracy = position.coords.accuracy;
      onChange({
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
        accuracyM: accuracy !== null && accuracy >= 0 ? Math.round(accuracy) : null,
      });
    } catch {
      setNotice("failed");
    } finally {
      setLocating(false);
    }
  };

  return (
    <View style={{ gap: spacing.sm }}>
      <SectionHeader title={t("reports.location.title")} />
      <Text style={[typography.caption, { color: colors["text-secondary"] }]}>{t("reports.location.hint")}</Text>

      {value ? (
        <>
          <ReportMap location={value} onMove={(next) => onChange(next)} />
          {MAPS_AVAILABLE ? (
            <Text style={[typography.caption, { color: colors["text-primary"] }]}>{t("reports.location.moveHint")}</Text>
          ) : null}
          {fromPhoto ? (
            <Text style={[typography.caption, { color: colors["text-secondary"] }]}>{t("reports.location.fromPhoto")}</Text>
          ) : value.accuracyM ? (
            <Text style={[typography.caption, { color: colors["text-secondary"] }]}>
              {t("reports.location.accuracy", { meters: value.accuracyM })}
            </Text>
          ) : null}
        </>
      ) : null}

      <Button
        label={locating ? t("reports.location.locating") : t("reports.location.useCurrent")}
        icon={LocateFixed}
        variant={value ? "secondary" : "primary"}
        loading={locating}
        onPress={() => void locateMe()}
      />
      {value ? (
        <Button label={t("reports.location.remove")} icon={X} variant="text" onPress={() => onChange(null)} />
      ) : MAPS_AVAILABLE ? (
        <Button
          label={t("reports.location.pickOnMap")}
          icon={MapPinned}
          variant="secondary"
          onPress={() => onChange(BARANGAY_MAP_CENTER)}
        />
      ) : null}

      {notice ? (
        <View
          accessibilityRole="alert"
          style={{ gap: spacing.sm, padding: spacing.md, borderRadius: radii.md, backgroundColor: colors["warning-surface"] }}
        >
          <Text style={[typography.caption, { color: colors["text-primary"] }]}>{t(`reports.location.${notice}`)}</Text>
          {notice === "blocked" ? (
            <Button label={t("reports.location.openSettings")} variant="text" onPress={() => void Linking.openSettings()} />
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

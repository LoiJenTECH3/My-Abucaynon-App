import type { ReportLocation } from "@abucaynon/shared";
import { MapPin } from "lucide-react-native";
import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { Platform, Text, View } from "react-native";
import MapView, { Marker } from "react-native-maps";

import { colors, radii, spacing, typography } from "@/theme";

/**
 * iOS uses Apple Maps (no key). Android's Google Maps crashes without an API
 * key, so without EXPO_PUBLIC_GOOGLE_MAPS_ANDROID_API_KEY the pin is shown as
 * coordinates instead of a map. Web (hall desktop) has no map either.
 */
export const MAPS_AVAILABLE =
  Platform.OS === "ios" ||
  (Platform.OS === "android" && Boolean(process.env.EXPO_PUBLIC_GOOGLE_MAPS_ANDROID_API_KEY));

/** Street-level zoom: about 300 m across. */
const DELTA = 0.003;

function toCoordinate(location: ReportLocation) {
  return { latitude: location.latitude, longitude: location.longitude };
}

/**
 * The report's pin on a map. With `onMove` the resident can drag the pin or tap
 * the map to move it; without it the map is a still picture of the spot.
 */
export function ReportMap({
  location,
  onMove,
  height = 240,
}: {
  location: ReportLocation;
  onMove?: (location: ReportLocation) => void;
  height?: number;
}) {
  const { t } = useTranslation();
  const map = useRef<MapView>(null);
  const editable = Boolean(onMove);

  // Follow pins set from outside the map (GPS button, photo location).
  useEffect(() => {
    map.current?.animateCamera({ center: { latitude: location.latitude, longitude: location.longitude } }, { duration: 300 });
  }, [location.latitude, location.longitude]);

  const coords = t("reports.location.coordinates", {
    lat: location.latitude.toFixed(5),
    lng: location.longitude.toFixed(5),
  });

  if (!MAPS_AVAILABLE) {
    return (
      <View
        accessible
        accessibilityLabel={`${t("reports.location.noMap")} ${coords}`}
        style={{
          flexDirection: "row",
          gap: spacing.sm,
          padding: spacing.md,
          borderRadius: radii.md,
          backgroundColor: colors["primary-surface"],
        }}
      >
        <MapPin size={22} color={colors.primary} strokeWidth={2.25} />
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={[typography.label, { color: colors.navy }]}>{coords}</Text>
          <Text style={[typography.caption, { color: colors["text-secondary"] }]}>{t("reports.location.noMap")}</Text>
        </View>
      </View>
    );
  }

  const move = (coordinate: { latitude: number; longitude: number }) =>
    onMove?.({ latitude: coordinate.latitude, longitude: coordinate.longitude, accuracyM: null });

  return (
    <View
      accessible={!editable}
      accessibilityLabel={`${t("reports.location.mapLabel")}. ${coords}`}
      style={{ height, borderRadius: radii.md, overflow: "hidden", borderWidth: 1, borderColor: colors.border }}
    >
      <MapView
        ref={map}
        style={{ flex: 1 }}
        initialRegion={{ ...toCoordinate(location), latitudeDelta: DELTA, longitudeDelta: DELTA }}
        // Picking the spot uses satellite imagery with street names on top ("hybrid"),
        // so residents can recognise rooftops, canals and roads around the problem.
        mapType={editable ? "hybrid" : "standard"}
        scrollEnabled={editable}
        zoomEnabled={editable}
        rotateEnabled={false}
        pitchEnabled={false}
        toolbarEnabled={false}
        showsUserLocation={editable}
        onPress={editable ? (e) => move(e.nativeEvent.coordinate) : undefined}
      >
        <Marker
          coordinate={toCoordinate(location)}
          draggable={editable}
          onDragEnd={(e) => move(e.nativeEvent.coordinate)}
          accessibilityLabel={coords}
        />
      </MapView>
    </View>
  );
}

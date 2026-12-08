import type { ReportLocation } from "@abucaynon/shared";
import { Image } from "expo-image";
import * as ImagePicker from "expo-image-picker";
import { Camera, ImagePlus, X } from "lucide-react-native";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Linking, Pressable, Text, View } from "react-native";

import { Button } from "@/components/ui/Button";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { Spinner } from "@/components/ui/Spinner";
import { colors, radii, spacing, typography } from "@/theme";

import { compressPhoto, exifLocation, type LocalPhoto } from "../photos";

type Notice = "cameraDenied" | "failed" | null;

/**
 * Up to `max` photos from the camera or the gallery. Each one is compressed on
 * the phone right away. When a gallery photo carries GPS data, `onPhotoLocation`
 * gets where it was taken (the parent decides whether to use it as the pin).
 */
export function PhotoPicker({
  photos,
  onChange,
  max,
  onPhotoLocation,
  disabled = false,
  hint,
}: {
  photos: LocalPhoto[];
  onChange: (photos: LocalPhoto[]) => void;
  max: number;
  onPhotoLocation?: (location: ReportLocation) => void;
  disabled?: boolean;
  /** Translated hint under the title; defaults to the report wording. */
  hint?: string;
}) {
  const { t } = useTranslation();
  const [preparing, setPreparing] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);
  const remaining = max - photos.length;

  const addAssets = async (assets: ImagePicker.ImagePickerAsset[]) => {
    setPreparing(true);
    try {
      const picked = assets.slice(0, remaining);
      const compressed = await Promise.all(picked.map((a) => compressPhoto(a)));
      onChange([...photos, ...compressed].slice(0, max));
      if (onPhotoLocation) {
        const located = picked.map((a) => exifLocation(a.exif)).find((l) => l !== null);
        if (located) onPhotoLocation(located);
      }
    } catch {
      setNotice("failed");
    } finally {
      setPreparing(false);
    }
  };

  const takePhoto = async () => {
    setNotice(null);
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) return setNotice("cameraDenied");
    const result = await ImagePicker.launchCameraAsync({ mediaTypes: "images", quality: 1 });
    if (!result.canceled) await addAssets(result.assets);
  };

  const choose = async () => {
    setNotice(null);
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: "images",
      quality: 1,
      allowsMultipleSelection: remaining > 1,
      selectionLimit: remaining,
      exif: Boolean(onPhotoLocation),
    });
    if (!result.canceled) await addAssets(result.assets);
  };

  const busy = disabled || preparing;

  return (
    <View style={{ gap: spacing.sm }}>
      <SectionHeader title={t("reports.photos.title")} />
      <Text style={[typography.caption, { color: colors["text-secondary"] }]}>
        {hint ?? t("reports.photos.hint", { max })}
      </Text>

      {photos.length > 0 || preparing ? (
        <View style={{ flexDirection: "row", gap: spacing.sm, flexWrap: "wrap" }}>
          {photos.map((photo, i) => (
            <View key={photo.key} style={{ width: 104, height: 104 }}>
              <Image
                source={{ uri: photo.uri }}
                contentFit="cover"
                accessibilityLabel={t("reports.photos.photoLabel", { n: i + 1 })}
                style={{ flex: 1, borderRadius: radii.md, backgroundColor: colors.border }}
              />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t("reports.photos.remove", { n: i + 1 })}
                disabled={busy}
                onPress={() => onChange(photos.filter((p) => p.key !== photo.key))}
                hitSlop={8}
                cssInterop={false}
                style={({ pressed }) => ({
                  position: "absolute",
                  top: -10,
                  right: -10,
                  width: 40,
                  height: 40,
                  borderRadius: 20,
                  alignItems: "center",
                  justifyContent: "center",
                  backgroundColor: pressed ? colors.navy : colors.error,
                  borderWidth: 2,
                  borderColor: "#FFFFFF",
                })}
              >
                <X size={20} color="#FFFFFF" strokeWidth={3} />
              </Pressable>
            </View>
          ))}
          {preparing ? (
            <View
              accessible
              accessibilityLabel={t("reports.photos.preparing")}
              style={{
                width: 104,
                height: 104,
                borderRadius: radii.md,
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: colors["primary-surface"],
              }}
            >
              <Spinner size={40} stroke={4} />
            </View>
          ) : null}
        </View>
      ) : null}

      {remaining > 0 ? (
        <View style={{ gap: spacing.sm }}>
          <Button
            label={t("reports.photos.takePhoto")}
            icon={Camera}
            variant="secondary"
            disabled={busy}
            onPress={() => void takePhoto()}
          />
          <Button
            label={t("reports.photos.choose")}
            icon={ImagePlus}
            variant="secondary"
            disabled={busy}
            onPress={() => void choose()}
          />
        </View>
      ) : (
        <Text style={[typography.caption, { color: colors["text-secondary"] }]}>{t("reports.photos.full")}</Text>
      )}

      {notice ? (
        <View
          accessibilityRole="alert"
          style={{ gap: spacing.sm, padding: spacing.md, borderRadius: radii.md, backgroundColor: colors["warning-surface"] }}
        >
          <Text style={[typography.caption, { color: colors["text-primary"] }]}>{t(`reports.photos.${notice}`)}</Text>
          {notice === "cameraDenied" ? (
            <Button label={t("reports.location.openSettings")} variant="text" onPress={() => void Linking.openSettings()} />
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

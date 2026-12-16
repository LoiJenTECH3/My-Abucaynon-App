import { Image } from "expo-image";
import { X } from "lucide-react-native";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Modal, Pressable, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { colors, radii, spacing, typography } from "@/theme";

type GalleryPhoto = { id: string; url: string | null; thumbUrl: string | null };

/** Thumbnails of private photos (signed URLs); tapping one opens it full screen. */
export function PhotoGallery({ photos }: { photos: GalleryPhoto[] }) {
  const { t } = useTranslation();
  const [viewing, setViewing] = useState<number | null>(null);
  const viewingPhoto = viewing !== null ? photos[viewing] : undefined;

  return (
    <>
      <View style={{ flexDirection: "row", gap: spacing.sm, flexWrap: "wrap" }}>
        {photos.map((photo, i) =>
          photo.thumbUrl ? (
            <Pressable
              key={photo.id}
              accessibilityRole="imagebutton"
              accessibilityLabel={t("reports.photos.viewLabel", { n: i + 1 })}
              onPress={() => setViewing(i)}
              cssInterop={false}
              style={({ pressed }) => ({
                width: 104,
                height: 104,
                opacity: pressed ? 0.8 : 1,
              })}
            >
              <Image
                source={{ uri: photo.thumbUrl }}
                contentFit="cover"
                transition={150}
                style={{
                  flex: 1,
                  borderRadius: radii.md,
                  backgroundColor: colors.border,
                }}
              />
            </Pressable>
          ) : (
            <View
              key={photo.id}
              style={{
                width: 104,
                height: 104,
                borderRadius: radii.md,
                padding: spacing.xs,
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: colors.border,
              }}
            >
              <Text
                style={[
                  typography.caption,
                  { color: colors["text-secondary"], textAlign: "center" },
                ]}
              >
                {t("reports.photos.unavailable")}
              </Text>
            </View>
          ),
        )}
      </View>
      <Modal
        visible={viewingPhoto !== undefined}
        animationType="fade"
        onRequestClose={() => setViewing(null)}
        supportedOrientations={["portrait"]}
      >
        <SafeAreaView style={{ flex: 1, backgroundColor: "#000000" }}>
          <View
            style={{
              flexDirection: "row",
              justifyContent: "flex-end",
              padding: spacing.sm,
            }}
          >
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t("common.close")}
              onPress={() => setViewing(null)}
              cssInterop={false}
              style={({ pressed }) => ({
                minHeight: 48,
                paddingHorizontal: spacing.md,
                flexDirection: "row",
                alignItems: "center",
                gap: spacing.xs,
                borderRadius: radii.pill,
                backgroundColor: pressed ? "#333333" : "#1F1F1F",
              })}
            >
              <X size={22} color="#FFFFFF" />
              <Text style={[typography.label, { color: "#FFFFFF" }]}>
                {t("common.close")}
              </Text>
            </Pressable>
          </View>
          {viewingPhoto?.url ? (
            <Image
              source={{ uri: viewingPhoto.url }}
              contentFit="contain"
              accessibilityLabel={t("reports.photos.photoLabel", {
                n: (viewing ?? 0) + 1,
              })}
              style={{ flex: 1 }}
            />
          ) : null}
        </SafeAreaView>
      </Modal>
    </>
  );
}

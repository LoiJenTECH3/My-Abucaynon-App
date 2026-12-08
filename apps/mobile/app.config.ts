import type { ConfigContext, ExpoConfig } from "expo/config";

/**
 * Extends app.json with values read from the environment at prebuild/build time.
 *
 * react-native-maps: iOS uses Apple Maps (no key). Android uses Google Maps,
 * which needs an API key restricted to this app's package + signing SHA-1 in
 * Google Cloud. Without one, the report screens show the pin as coordinates
 * instead of a map (see MAPS_AVAILABLE in features/reports/components/ReportMap).
 */
export default ({ config }: ConfigContext): ExpoConfig => {
  const androidMapsKey = process.env.EXPO_PUBLIC_GOOGLE_MAPS_ANDROID_API_KEY;
  return {
    ...config,
    name: config.name ?? "My_Abucaynon_App",
    slug: config.slug ?? "My_Abucaynon_App",
    plugins: [
      ...(config.plugins ?? []),
      ["react-native-maps", androidMapsKey ? { androidGoogleMapsApiKey: androidMapsKey } : {}],
    ],
  };
};

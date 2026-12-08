import { DEVELOPER_LOGO } from "@/components/ui/Spinner";

// Demo artwork cropped from design/Authentication-Flow.png (logo from
// design/Barangay-91-Abucay-Logo.png). Swap for final artwork when available.
export const authImages = {
  logo: require("@/assets/images/auth/logo.png"),
  // 360px copy for small spots (Log In 116pt, Home header 60pt): far less to decode.
  logoSmall: require("@/assets/images/auth/logo-small.png"),
  welcomeFamily: require("@/assets/images/auth/welcome-family.jpg"),
  // Splash background with the seal, text, spinner and status bar painted out.
  splashTop: require("@/assets/images/auth/splash-top.jpg"),
  verify: require("@/assets/images/auth/verify-illustration.png"),
  forgot: require("@/assets/images/auth/forgot-illustration.png"),
  // Developer logo shown inside the splash spinner. 192px square copy of
  // design/LoiJenTECH Logo Round png.png (the original is 2080×2048, 8 MB).
  developerLogo: DEVELOPER_LOGO,
};

// Demo artwork cropped from design/Authentication-Flow.png (logo from
// design/Barangay-91-Abucay-Logo.png). Swap for final artwork when available.
export const authImages = {
  logo: require("@/assets/images/auth/logo.png"),
  welcomeFamily: require("@/assets/images/auth/welcome-family.png"),
  // Splash background with the seal, text, spinner and status bar painted out.
  splashTop: require("@/assets/images/auth/splash-top.png"),
  verify: require("@/assets/images/auth/verify-illustration.png"),
  forgot: require("@/assets/images/auth/forgot-illustration.png"),
};

/** Demo values shown in the mockup. Replace with real Clerk data in Sprint 1. */
export const authDemo = {
  email: "juan.dela.cruz@email.com",
  otp: "742916",
  resendSeconds: 58,
};

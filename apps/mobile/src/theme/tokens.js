// Design tokens shared by tailwind.config.js (NativeWind classes) and TS code
// (gradients, shadows, SVG fills). Values sampled from design/Authentication-Flow.png
// and design/My Abucaynon App Design System.png.

const colors = {
  primary: "#0D47A1",
  "primary-light": "#1976D2",
  accent: "#FFC107",
  "accent-dark": "#FFA000",
  success: "#2E7D32",
  // Amber dark enough for AA text on white/amber-50; the bright accent is for fills only.
  warning: "#A15C00",
  error: "#D32F2F",
  // Page background: a soft sky blue so white cards and fields stand out against it.
  surface: "#CDE6F8",
  border: "#E0E6F2",
  "text-primary": "#1A1A1A",
  // Darker than a plain gray so it keeps AA contrast on the blue page background.
  "text-secondary": "#374151",
  placeholder: "#A0A7B4", // faded sample text inside empty fields
  info: "#0288D1",
  background: "#FFFFFF",

  // Light tints behind status chips / icon tiles (Component Library: Status Chip, Service Card)
  "primary-surface": "#E8F0FC",
  "success-surface": "#E8F5E9",
  "error-surface": "#FDECEA",
  "info-surface": "#E1F5FE",
  "warning-surface": "#FFF4DC",
  "accent-surface": "#FFF8E1",

  // Auth-flow specific
  navy: "#0B1468", // headings
  "navy-soft": "#1B2563", // subtitles
  ink: "#141B2D", // body + input labels
  link: "#1438E8", // underlined links
  "field-border": "#C4D1E4",
  "dot-inactive": "#AAB4C3",
};

const fonts = {
  "poppins-extrabold": ["Poppins_800ExtraBold"],
  "poppins-bold": ["Poppins_700Bold"],
  "poppins-semibold": ["Poppins_600SemiBold"],
  "poppins-medium": ["Poppins_500Medium"],
  inter: ["Inter_400Regular"],
  "inter-medium": ["Inter_500Medium"],
  "inter-semibold": ["Inter_600SemiBold"],
  "inter-bold": ["Inter_700Bold"],
};

const gradients = {
  button: ["#0A6CFA", "#0447DC", "#0335CC"],
  screen: ["#EDF4FE", "#F7FAFF", "#FAFCFF"],
  // Home backdrop: dark sky blue behind the header, fading into the page sky blue.
  sky: ["#2E86D1", "#5FA8E2", "#93C6EE", "#B3D8F4", "#CDE6F8"],
};

// Spacing & Grid: 8-pt system, 16px side margins and gutters on mobile.
const spacing = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32, xxl: 40, gutter: 16, screenX: 16 };

// Rounded corners for buttons, inputs, chips and cards.
const radii = { sm: 8, md: 12, lg: 16, pill: 999 };

module.exports = { colors, fonts, gradients, spacing, radii };

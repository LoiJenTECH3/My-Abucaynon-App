/** @type {import('tailwindcss').Config} */
const { colors, fonts } = require("./src/theme/tokens.js");

module.exports = {
  content: ["./src/**/*.{js,jsx,ts,tsx}"],
  presets: [require("nativewind/preset")],
  // "class" (not "media") so NativeWind on web doesn't throw when the scheme is set manually.
  darkMode: "class",
  theme: {
    extend: {
      colors,
      fontFamily: fonts,
    },
  },
  plugins: [],
};

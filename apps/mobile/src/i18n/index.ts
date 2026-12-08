import { getLocales } from "expo-localization";
import { createInstance } from "i18next";
import { initReactI18next } from "react-i18next";

import en from "./locales/en";
import fil from "./locales/fil";

const deviceLanguage = getLocales()[0]?.languageCode;

const i18n = createInstance();

void i18n.use(initReactI18next).init({
  resources: { en: { translation: en }, fil: { translation: fil } },
  lng: deviceLanguage === "fil" || deviceLanguage === "tl" ? "fil" : "en",
  fallbackLng: "en",
  interpolation: { escapeValue: false },
});

export default i18n;

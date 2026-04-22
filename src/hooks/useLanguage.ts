import { useTranslation } from "react-i18next";
import i18n from "@/lib/i18n/i18n";
import { useCallback } from "react";

export function useLanguage() {
  const { t, i18n: i18nInstance } = useTranslation();

  const currentLanguage = i18nInstance.language as "en" | "ar";
  const isRTL = currentLanguage === "ar";

  const changeLanguage = useCallback(
    (lang: "en" | "ar") => {
      i18nInstance.changeLanguage(lang);
      // For ERP: update document direction
      document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
      document.documentElement.lang = lang;
    },
    [i18nInstance]
  );

  const toggleLanguage = useCallback(() => {
    const next = currentLanguage === "en" ? "ar" : "en";
    changeLanguage(next);
  }, [currentLanguage, changeLanguage]);

  return { t, currentLanguage, isRTL, changeLanguage, toggleLanguage };
}

export { i18n };

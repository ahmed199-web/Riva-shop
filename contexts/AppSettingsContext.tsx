import React, { createContext, useContext, useState, useEffect, ReactNode } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Language } from "@/constants/translations";

interface AppSettings {
  language: Language;
  isDark: boolean;
  toggleLanguage: () => void;
  toggleDarkMode: () => void;
}

const AppSettingsContext = createContext<AppSettings>({
  language: "ar",
  isDark: true,
  toggleLanguage: () => {},
  toggleDarkMode: () => {},
});

const SETTINGS_KEY = "riva_app_settings";

export function AppSettingsProvider({ children }: { children: ReactNode }) {
  const [language, setLanguage] = useState<Language>("ar");
  const [isDark, setIsDark] = useState(true);

  useEffect(() => {
    AsyncStorage.getItem(SETTINGS_KEY).then((stored) => {
      if (stored) {
        const parsed = JSON.parse(stored);
        if (parsed.language) setLanguage(parsed.language);
        if (parsed.isDark !== undefined) setIsDark(parsed.isDark);
      }
    });
  }, []);

  const save = (lang: Language, dark: boolean) => {
    AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify({ language: lang, isDark: dark }));
  };

  const toggleLanguage = () => {
    const next = language === "ar" ? "en" : "ar";
    setLanguage(next);
    save(next, isDark);
  };

  const toggleDarkMode = () => {
    const next = !isDark;
    setIsDark(next);
    save(language, next);
  };

  return (
    <AppSettingsContext.Provider value={{ language, isDark, toggleLanguage, toggleDarkMode }}>
      {children}
    </AppSettingsContext.Provider>
  );
}

export function useAppSettings() {
  return useContext(AppSettingsContext);
}

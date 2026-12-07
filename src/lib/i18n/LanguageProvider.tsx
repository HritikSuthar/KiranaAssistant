"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { useRouter } from "next/navigation";
import {
  DICTIONARIES,
  LANGUAGE_COOKIE_NAME,
  type AppLanguage,
  type Dictionary,
} from "@/lib/i18n/dictionary";

interface LanguageContextValue {
  language: AppLanguage;
  dict: Dictionary;
  setLanguage: (lang: AppLanguage) => void;
  toggleLanguage: () => void;
}

const LanguageContext = createContext<LanguageContextValue>({
  language: "en",
  dict: DICTIONARIES.en,
  setLanguage: () => {},
  toggleLanguage: () => {},
});

interface LanguageProviderProps {
  initialLanguage: AppLanguage;
  children: React.ReactNode;
}

export function LanguageProvider({
  initialLanguage,
  children,
}: LanguageProviderProps) {
  const router = useRouter();
  const [language, setLanguageState] = useState<AppLanguage>(initialLanguage);

  useEffect(() => {
    setLanguageState(initialLanguage);
  }, [initialLanguage]);

  const setLanguage = useCallback(
    (next: AppLanguage) => {
      setLanguageState(next);
      try {
        localStorage.setItem(LANGUAGE_COOKIE_NAME, next);
      } catch {
        // Ignore storage errors in private browsing
      }
      document.cookie = `${LANGUAGE_COOKIE_NAME}=${next}; path=/; max-age=31536000; SameSite=Lax`;
      router.refresh();
    },
    [router]
  );

  const toggleLanguage = useCallback(() => {
    setLanguage(language === "en" ? "hi" : "en");
  }, [language, setLanguage]);

  const value = useMemo<LanguageContextValue>(
    () => ({
      language,
      dict: DICTIONARIES[language],
      setLanguage,
      toggleLanguage,
    }),
    [language, setLanguage, toggleLanguage]
  );

  return (
    <LanguageContext.Provider value={value}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  return useContext(LanguageContext);
}

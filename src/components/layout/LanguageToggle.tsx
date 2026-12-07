"use client";

import { Languages } from "lucide-react";
import { useLanguage } from "@/lib/i18n/LanguageProvider";

interface LanguageToggleProps {
  compact?: boolean;
}

export function LanguageToggle({ compact = false }: LanguageToggleProps) {
  const { language, toggleLanguage } = useLanguage();

  return (
    <button
      type="button"
      onClick={toggleLanguage}
      aria-label="Switch language between English and Hindi"
      className={`inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-slate-200 bg-white font-semibold text-slate-700 transition hover:bg-slate-100 active:bg-slate-200 ${
        compact ? "px-2.5 text-xs" : "px-3.5 text-sm"
      }`}
    >
      <Languages className="h-4 w-4 text-emerald-700" />
      <span>{language === "en" ? "हिंदी" : "EN"}</span>
    </button>
  );
}

"use client";

import { useEffect } from "react";
import Link from "next/link";
import { AlertTriangle, RotateCcw } from "lucide-react";
import { useLanguage } from "@/lib/i18n/LanguageProvider";

interface AppErrorPageProps {
  error: Error & { digest?: string };
  reset: () => void;
}

export default function AppErrorPage({ error, reset }: AppErrorPageProps) {
  const { dict } = useLanguage();

  useEffect(() => {
    console.error("Shop app error:", error);
  }, [error]);

  return (
    <div className="rounded-2xl border border-red-200 bg-white p-6 text-center shadow-xs">
      <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-red-100 text-red-700">
        <AlertTriangle className="h-6 w-6" />
      </div>
      <h1 className="text-lg font-bold text-slate-900">
        {dict.errors.somethingWrong}
      </h1>
      <p className="mt-1 text-sm text-slate-600">
        Could not load this shop screen. Check your network and try again.
      </p>
      <div className="mt-5 flex flex-col gap-2.5">
        <button
          type="button"
          onClick={reset}
          className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 text-sm font-semibold text-white hover:bg-emerald-800"
        >
          <RotateCcw className="h-4 w-4" />
          <span>{dict.errors.tryAgain}</span>
        </button>
        <Link
          href="/app"
          className="inline-flex min-h-12 w-full items-center justify-center rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50"
        >
          {dict.nav.home}
        </Link>
      </div>
    </div>
  );
}

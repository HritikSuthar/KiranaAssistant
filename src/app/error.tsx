"use client";

import { useEffect } from "react";
import Link from "next/link";
import { AlertTriangle, RotateCcw } from "lucide-react";
import { useLanguage } from "@/lib/i18n/LanguageProvider";

interface ErrorPageProps {
  error: Error & { digest?: string };
  reset: () => void;
}

export default function RootErrorPage({ error, reset }: ErrorPageProps) {
  const { dict } = useLanguage();

  useEffect(() => {
    console.error("Application error:", error);
  }, [error]);

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col items-center justify-center px-4 text-center">
      <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-red-100 text-red-700">
        <AlertTriangle className="h-7 w-7" />
      </div>
      <h1 className="text-xl font-bold text-slate-900">
        {dict.errors.somethingWrong}
      </h1>
      <p className="mt-2 text-sm text-slate-600">
        Please check your internet connection and try again.
      </p>
      <div className="mt-6 flex w-full flex-col gap-2.5">
        <button
          type="button"
          onClick={reset}
          className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 px-5 text-base font-semibold text-white hover:bg-emerald-800"
        >
          <RotateCcw className="h-4 w-4" />
          <span>{dict.errors.tryAgain}</span>
        </button>
        <Link
          href="/"
          className="inline-flex min-h-12 w-full items-center justify-center rounded-xl border border-slate-300 bg-white px-5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
        >
          {dict.errors.backHome}
        </Link>
      </div>
    </main>
  );
}

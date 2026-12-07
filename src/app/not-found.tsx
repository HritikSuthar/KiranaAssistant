"use client";

import Link from "next/link";
import { FileQuestion } from "lucide-react";
import { useLanguage } from "@/lib/i18n/LanguageProvider";

export default function NotFoundPage() {
  const { dict } = useLanguage();

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col items-center justify-center px-4 text-center">
      <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-600">
        <FileQuestion className="h-7 w-7" />
      </div>
      <h1 className="text-2xl font-bold text-slate-900">
        {dict.errors.notFoundTitle}
      </h1>
      <p className="mt-2 text-sm text-slate-600">{dict.errors.notFoundDesc}</p>
      <Link
        href="/"
        className="mt-6 inline-flex min-h-12 items-center justify-center rounded-xl bg-emerald-700 px-6 text-base font-semibold text-white hover:bg-emerald-800"
      >
        {dict.errors.backHome}
      </Link>
    </main>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { Store } from "lucide-react";
import { LoginForm } from "@/components/auth/LoginForm";
import { LanguageToggle } from "@/components/layout/LanguageToggle";
import { getServerLanguage } from "@/lib/i18n/server";
import { getDictionary } from "@/lib/i18n/dictionary";
import { getOptionalSupabaseEnv } from "@/lib/supabase/env";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Sign In",
  description: "Sign in to your Kirana Saathi shop account.",
};

interface LoginPageProps {
  searchParams: Promise<{ next?: string; error?: string }>;
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const params = await searchParams;
  const lang = await getServerLanguage();
  const dict = getDictionary(lang);
  const envConfigured = Boolean(getOptionalSupabaseEnv());

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center px-4 py-8">
      <div className="mb-4 flex justify-end">
        <LanguageToggle compact />
      </div>

      <div className="mb-6 text-center">
        <Link
          href="/"
          className="mx-auto mb-3 inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-700 text-white shadow-sm"
        >
          <Store className="h-7 w-7" />
        </Link>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          {dict.appName}
        </h1>
        <p className="mt-1 text-sm text-slate-600">{dict.tagline}</p>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <LoginForm
          nextPath={params.next}
          initialError={params.error}
          envConfigured={envConfigured}
        />
      </div>
    </main>
  );
}

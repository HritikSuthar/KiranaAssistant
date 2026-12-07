"use client";

import Link from "next/link";
import {
  Store,
  ArrowRight,
  ReceiptIndianRupee,
  Package,
  BookOpen,
  TrendingUp,
  ShieldCheck,
  Smartphone,
} from "lucide-react";
import { useLanguage } from "@/lib/i18n/LanguageProvider";
import { LanguageToggle } from "@/components/layout/LanguageToggle";

interface LandingContentProps {
  primaryHref: string;
  isSignedIn: boolean;
  envConfigured: boolean;
}

export function LandingContent({
  primaryHref,
  isSignedIn,
  envConfigured,
}: LandingContentProps) {
  const { dict } = useLanguage();

  const features = [
    {
      title: dict.landing.features.billingTitle,
      desc: dict.landing.features.billingDesc,
      icon: ReceiptIndianRupee,
    },
    {
      title: dict.landing.features.inventoryTitle,
      desc: dict.landing.features.inventoryDesc,
      icon: Package,
    },
    {
      title: dict.landing.features.udhaarTitle,
      desc: dict.landing.features.udhaarDesc,
      icon: BookOpen,
    },
    {
      title: dict.landing.features.reorderTitle,
      desc: dict.landing.features.reorderDesc,
      icon: TrendingUp,
    },
  ];

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-lg flex-col justify-between px-4 py-6">
      <div className="space-y-8">
        {/* Top Bar */}
        <header className="flex items-center justify-between gap-3">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-700 text-white shadow-xs">
              <Store className="h-6 w-6" />
            </div>
            <span className="text-lg font-extrabold tracking-tight text-slate-900">
              {dict.appName}
            </span>
          </Link>
          <LanguageToggle compact />
        </header>

        {/* Hero */}
        <section className="space-y-4">
          <span className="inline-block rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-800">
            {dict.landing.badge}
          </span>
          <h1 className="text-3xl leading-tight font-extrabold tracking-tight text-slate-900">
            {dict.landing.heroTitle}
          </h1>
          <p className="text-base leading-relaxed text-slate-600">
            {dict.landing.heroSubtitle}
          </p>

          <div className="space-y-2.5 pt-2">
            <Link
              href={primaryHref}
              className="flex min-h-13 w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 px-5 py-3 text-base font-bold text-white shadow-xs transition hover:bg-emerald-800 active:bg-emerald-900"
            >
              <span>
                {isSignedIn ? dict.auth.openMyShop : dict.landing.ctaStart}
              </span>
              <ArrowRight className="h-5 w-5" />
            </Link>

            {!isSignedIn && (
              <Link
                href="/login"
                className="flex min-h-12 w-full items-center justify-center rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-800 hover:bg-slate-50"
              >
                {dict.landing.ctaSignIn}
              </Link>
            )}

            {!envConfigured && (
              <p className="text-center text-xs text-amber-700">
                Setup note: Add your Supabase keys in <code>.env.local</code>{" "}
                before signing in.
              </p>
            )}
          </div>
        </section>

        {/* Features */}
        <section className="space-y-3">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
            {dict.landing.featuresTitle}
          </h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {features.map((feat) => {
              const Icon = feat.icon;
              return (
                <div
                  key={feat.title}
                  className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs"
                >
                  <div className="mb-2.5 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="text-sm font-bold text-slate-900">
                    {feat.title}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">
                    {feat.desc}
                  </p>
                </div>
              );
            })}
          </div>
        </section>

        {/* Trust strip */}
        <section className="grid grid-cols-2 gap-3">
          <div className="flex items-start gap-2.5 rounded-2xl border border-slate-200 bg-white p-3.5">
            <Smartphone className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" />
            <p className="text-xs font-medium text-slate-700">
              Lightweight PWA built for everyday Android phones
            </p>
          </div>
          <div className="flex items-start gap-2.5 rounded-2xl border border-slate-200 bg-white p-3.5">
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" />
            <p className="text-xs font-medium text-slate-700">
              Private per-shop data secured by Postgres RLS
            </p>
          </div>
        </section>
      </div>

      {/* Footer */}
      <footer className="mt-10 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-5 text-xs text-slate-500">
        <span>© {new Date().getFullYear()} Kirana Saathi</span>
        <div className="flex items-center gap-4">
          <Link href="/privacy" className="font-semibold hover:text-slate-800">
            {dict.landing.privacyLink}
          </Link>
          <Link href="/terms" className="font-semibold hover:text-slate-800">
            {dict.landing.termsLink}
          </Link>
        </div>
      </footer>
    </div>
  );
}

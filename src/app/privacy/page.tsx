import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ShieldCheck } from "lucide-react";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description:
    "How Kirana Saathi stores, isolates, and protects your shop, customer, and billing data.",
};

export default function PrivacyPolicyPage() {
  return (
    <main className="mx-auto min-h-dvh w-full max-w-2xl px-4 py-8">
      <Link
        href="/"
        className="mb-6 inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-emerald-700 hover:underline"
      >
        <ArrowLeft className="h-4 w-4" />
        <span>Back to Kirana Saathi</span>
      </Link>

      <article className="space-y-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-slate-900">
              Privacy Policy
            </h1>
            <p className="text-xs text-slate-500">Last updated: December 2026</p>
          </div>
        </div>

        <section className="space-y-2 text-sm leading-relaxed text-slate-700">
          <h2 className="text-base font-bold text-slate-900">
            1. Data We Collect
          </h2>
          <p>
            Kirana Saathi stores only the information you provide to run your
            shop: your sign-in email (or Google account identifier), shop name
            and contact details, product inventory, customer names and{" "}
            <code>+91</code> mobile numbers, sales bills, udhaar ledger entries,
            and WhatsApp message logs.
          </p>
        </section>

        <section className="space-y-2 text-sm leading-relaxed text-slate-700">
          <h2 className="text-base font-bold text-slate-900">
            2. Strict Per-Shop Isolation
          </h2>
          <p>
            All shop data is stored in Supabase PostgreSQL with Row Level
            Security (RLS) enabled on every table. Only the authenticated shop
            owner can view or modify their shop&apos;s products, customers,
            bills, and ledger records.
          </p>
        </section>

        <section className="space-y-2 text-sm leading-relaxed text-slate-700">
          <h2 className="text-base font-bold text-slate-900">
            3. Public Bill Links (`/b/[token]`)
          </h2>
          <p>
            When you share a digital bill link, anyone with that unguessable
            token can view only that single itemised bill (shop name, date,
            items, and total). Customer phone numbers, udhaar balances, and other
            shop records are never exposed on public bill pages.
          </p>
        </section>

        <section className="space-y-2 text-sm leading-relaxed text-slate-700">
          <h2 className="text-base font-bold text-slate-900">
            4. WhatsApp Sharing &amp; Third Parties
          </h2>
          <p>
            WhatsApp sharing opens a <code>wa.me</code> link directly on your
            device so you review and send messages yourself. We do not sell your
            data or run third-party advertising trackers.
          </p>
        </section>

        <section className="space-y-2 text-sm leading-relaxed text-slate-700">
          <h2 className="text-base font-bold text-slate-900">
            5. Your Rights &amp; Data Deletion
          </h2>
          <p>
            You own your shop data. You can edit or remove products, customers,
            or request full shop account deletion at any time by contacting your
            app administrator.
          </p>
        </section>
      </article>
    </main>
  );
}

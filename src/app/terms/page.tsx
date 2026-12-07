import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, FileText } from "lucide-react";

export const metadata: Metadata = {
  title: "Terms of Service",
  description: "Terms of Service for using Kirana Saathi.",
};

export default function TermsPage() {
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
            <FileText className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-slate-900">
              Terms of Service
            </h1>
            <p className="text-xs text-slate-500">Last updated: December 2026</p>
          </div>
        </div>

        <section className="space-y-2 text-sm leading-relaxed text-slate-700">
          <h2 className="text-base font-bold text-slate-900">
            1. Purpose of Service
          </h2>
          <p>
            Kirana Saathi is a billing, inventory, udhaar ledger, and reorder
            forecasting assistant built for small retail and kirana shops. It is
            provided as a record-keeping tool and does not replace statutory GST
            invoicing or professional accounting advice.
          </p>
        </section>

        <section className="space-y-2 text-sm leading-relaxed text-slate-700">
          <h2 className="text-base font-bold text-slate-900">
            2. Account Responsibility
          </h2>
          <p>
            You are responsible for keeping your login credentials secure and
            for verifying bill totals, stock quantities, customer phone numbers,
            and WhatsApp messages before sending them to customers.
          </p>
        </section>

        <section className="space-y-2 text-sm leading-relaxed text-slate-700">
          <h2 className="text-base font-bold text-slate-900">
            3. Demand Forecasts &amp; Availability
          </h2>
          <p>
            Reorder suggestions are estimates computed from your past sales
            history and should be reviewed alongside your local knowledge of
            festivals, supplier availability, and shelf life.
          </p>
        </section>

        <section className="space-y-2 text-sm leading-relaxed text-slate-700">
          <h2 className="text-base font-bold text-slate-900">
            4. Acceptable Use
          </h2>
          <p>
            You agree not to misuse WhatsApp sharing for unsolicited spam, not
            to attempt unauthorized access to other shops&apos; data, and to
            comply with applicable Indian laws.
          </p>
        </section>
      </article>
    </main>
  );
}

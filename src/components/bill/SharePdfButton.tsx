"use client";

import { useState } from "react";
import { FileDown, Share2 } from "lucide-react";
import { shareOrDownloadBillPdf } from "@/lib/bill-pdf";
import type { PublicBillData } from "@/types/database";

interface SharePdfButtonProps {
  bill: PublicBillData;
  className?: string;
}

export function SharePdfButton({ bill, className = "" }: SharePdfButtonProps) {
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<string | null>(null);

  async function handleClick() {
    setBusy(true);
    setStatus(null);
    try {
      const outcome = await shareOrDownloadBillPdf(bill);
      if (outcome === "shared") setStatus("PDF shared");
      else if (outcome === "downloaded") setStatus("PDF downloaded");
    } catch {
      setStatus("Could not create PDF");
    } finally {
      setBusy(false);
    }
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={busy}
      className={`inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-800 transition hover:bg-slate-50 active:bg-slate-100 disabled:opacity-60 ${className}`}
    >
      {busy ? (
        <span>Preparing PDF...</span>
      ) : (
        <>
          <Share2 className="h-4 w-4 sm:hidden" />
          <FileDown className="hidden h-4 w-4 sm:block" />
          <span>{status ?? "Share PDF"}</span>
        </>
      )}
    </button>
  );
}

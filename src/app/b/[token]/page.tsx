import { notFound } from "next/navigation";
import { createClient as createAnonClient } from "@supabase/supabase-js";
import { Store, ReceiptText } from "lucide-react";
import { formatINR, formatQty } from "@/lib/format";
import { getOptionalSupabaseEnv } from "@/lib/supabase/env";
import { SharePdfButton } from "@/components/bill/SharePdfButton";
import type { PublicBillData } from "@/types/database";

export const dynamic = "force-dynamic";

interface PublicBillPageProps {
  params: Promise<{ token: string }>;
}

export default async function PublicBillPage({ params }: PublicBillPageProps) {
  const { token } = await params;

  const env = getOptionalSupabaseEnv();

  if (!env || !token || token.length < 16) {
    notFound();
  }

  const supabase = createAnonClient(env.url, env.anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data, error } = await supabase.rpc("get_public_bill_by_token", {
    p_token: token,
  });

  if (error || !data) {
    notFound();
  }

  const bill = data as PublicBillData;

  return (
    <main className="mx-auto min-h-dvh w-full max-w-md px-4 py-6">
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        {/* Shop Header (Public Bill Info Only) */}
        <div className="border-b border-slate-100 bg-emerald-700 px-5 py-5 text-white">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/15">
              <Store className="h-6 w-6" />
            </div>
            <div className="min-w-0">
              <h1 className="truncate text-lg font-bold">{bill.shop_name}</h1>
              {(bill.shop_city || bill.shop_phone) && (
                <p className="truncate text-xs text-emerald-100">
                  {[bill.shop_city, bill.shop_phone].filter(Boolean).join(" • ")}
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Bill Meta */}
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5 text-sm">
          <div>
            <p className="font-semibold text-slate-900">
              Bill #{bill.bill_id.slice(0, 8).toUpperCase()}
            </p>
            <p className="text-xs text-slate-500">
              {new Date(bill.created_at).toLocaleString("en-IN", {
                day: "numeric",
                month: "short",
                year: "numeric",
                hour: "2-digit",
                minute: "2-digit",
              })}
            </p>
          </div>
          <span
            className={`rounded-full px-3 py-1 text-xs font-bold ${
              bill.payment_type === "udhaar"
                ? "bg-amber-100 text-amber-800"
                : "bg-emerald-100 text-emerald-800"
            }`}
          >
            {bill.payment_type === "udhaar" ? "Udhaar" : "Cash / UPI"}
          </span>
        </div>

        {/* Itemised Lines */}
        <div className="px-5 py-4">
          <div className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-400">
            <ReceiptText className="h-3.5 w-3.5" />
            <span>Items</span>
          </div>

          <ul className="divide-y divide-slate-100">
            {bill.items.map((item, index) => (
              <li
                key={`${item.product_name}-${index}`}
                className="flex items-start justify-between gap-3 py-2.5 text-sm"
              >
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-slate-900">
                    {item.product_name}
                  </p>
                  <p className="text-xs text-slate-500">
                    {formatQty(item.quantity)} {item.unit} ×{" "}
                    {formatINR(item.unit_price)}
                  </p>
                </div>
                <p className="shrink-0 font-semibold text-slate-900">
                  {formatINR(item.line_total)}
                </p>
              </li>
            ))}
          </ul>

          <div className="mt-4 flex items-center justify-between border-t-2 border-dashed border-slate-200 pt-4">
            <span className="text-base font-bold text-slate-900">
              Total Amount
            </span>
            <span className="text-xl font-extrabold text-emerald-700">
              {formatINR(bill.total_amount)}
            </span>
          </div>
        </div>

        {/* Actions */}
        <div className="border-t border-slate-100 bg-slate-50 p-4">
          <SharePdfButton bill={bill} className="w-full" />
        </div>
      </div>

      <p className="mt-4 text-center text-xs text-slate-400">
        Digital bill generated via Kirana Saathi
      </p>
    </main>
  );
}

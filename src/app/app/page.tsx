import Link from "next/link";
import {
  ReceiptIndianRupee,
  Package,
  AlertTriangle,
  ArrowRight,
  BookOpen,
  TrendingUp,
  IndianRupee,
} from "lucide-react";
import { getAuthenticatedUserAndShop } from "@/lib/shop";
import { createClient } from "@/lib/supabase/server";
import { formatINR, formatQty } from "@/lib/format";
import { getISTDayStartISO } from "@/lib/date";
import { getServerLanguage } from "@/lib/i18n/server";
import { getDictionary } from "@/lib/i18n/dictionary";
import type { Customer, LedgerEntry, Product, Sale } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function AppHomePage() {
  const [{ shop }, lang] = await Promise.all([
    getAuthenticatedUserAndShop(),
    getServerLanguage(),
  ]);
  const dict = getDictionary(lang);
  const supabase = await createClient();
  const todayStartIso = getISTDayStartISO();

  const [
    { data: productsData },
    { data: todaySalesData },
    { data: recentSalesData },
    { data: customersData },
    { data: ledgerData },
  ] = await Promise.all([
    supabase
      .from("products")
      .select("id, name, unit, stock_qty, low_stock_threshold, is_active")
      .eq("shop_id", shop!.id),
    supabase
      .from("sales")
      .select("id, total_amount, payment_type")
      .eq("shop_id", shop!.id)
      .gte("created_at", todayStartIso),
    supabase
      .from("sales")
      .select("id, total_amount, payment_type, created_at")
      .eq("shop_id", shop!.id)
      .order("created_at", { ascending: false })
      .limit(5),
    supabase
      .from("customers")
      .select("id, name, phone")
      .eq("shop_id", shop!.id),
    supabase
      .from("ledger_entries")
      .select("customer_id, entry_type, amount")
      .eq("shop_id", shop!.id),
  ]);

  const todaySales = (todaySalesData ?? []) as Pick<
    Sale,
    "id" | "total_amount" | "payment_type"
  >[];
  let todayTotal = 0;
  let todayCash = 0;
  let todayUdhaar = 0;
  for (const s of todaySales) {
    const amt = Number(s.total_amount) || 0;
    todayTotal += amt;
    if (s.payment_type === "udhaar") todayUdhaar += amt;
    else todayCash += amt;
  }

  const products = (productsData ?? []) as Pick<
    Product,
    "id" | "name" | "unit" | "stock_qty" | "low_stock_threshold" | "is_active"
  >[];
  const activeProducts = products.filter((p) => p.is_active);
  const lowStockItems = activeProducts
    .filter((p) => Number(p.stock_qty) <= Number(p.low_stock_threshold))
    .sort((a, b) => Number(a.stock_qty) - Number(b.stock_qty));

  const customers = (customersData ?? []) as Pick<
    Customer,
    "id" | "name" | "phone"
  >[];
  const customerMap = new Map(customers.map((c) => [c.id, c]));
  const ledgerEntries = (ledgerData ?? []) as Pick<
    LedgerEntry,
    "customer_id" | "entry_type" | "amount"
  >[];

  const balances = new Map<string, number>();
  for (const entry of ledgerEntries) {
    const prev = balances.get(entry.customer_id) ?? 0;
    const amt = Number(entry.amount) || 0;
    balances.set(
      entry.customer_id,
      entry.entry_type === "credit_given" ? prev + amt : prev - amt
    );
  }

  const pendingUdhaarList = Array.from(balances.entries())
    .map(([customerId, due]) => ({
      customer: customerMap.get(customerId),
      due: Math.round(due * 100) / 100,
    }))
    .filter(
      (
        item
      ): item is {
        customer: Pick<Customer, "id" | "name" | "phone">;
        due: number;
      } => Boolean(item.customer) && item.due > 0.005
    )
    .sort((a, b) => b.due - a.due);

  const totalPendingUdhaar = pendingUdhaarList.reduce(
    (sum, item) => sum + item.due,
    0
  );
  const topUdhaar = pendingUdhaarList.slice(0, 5);

  const recentSales = (recentSalesData ?? []) as Pick<
    Sale,
    "id" | "total_amount" | "payment_type" | "created_at"
  >[];

  return (
    <div className="space-y-5">
      {/* Today's Sales Card */}
      <section className="rounded-2xl bg-emerald-700 p-4 text-white shadow-xs">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-emerald-100">
              {dict.dashboard.todaysSales}
            </p>
            <p className="mt-1 text-3xl font-extrabold tracking-tight">
              {formatINR(todayTotal)}
            </p>
            <p className="mt-0.5 text-xs text-emerald-100">
              {todaySales.length}{" "}
              {todaySales.length === 1
                ? dict.dashboard.billToday
                : dict.dashboard.billsToday}
            </p>
          </div>
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/15">
            <IndianRupee className="h-6 w-6" />
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2 border-t border-white/15 pt-3 text-xs">
          <div>
            <p className="text-emerald-100">{dict.dashboard.cashUpi}</p>
            <p className="text-sm font-bold">{formatINR(todayCash)}</p>
          </div>
          <div>
            <p className="text-emerald-100">{dict.dashboard.udhaar}</p>
            <p className="text-sm font-bold">{formatINR(todayUdhaar)}</p>
          </div>
        </div>
      </section>

      {/* Primary Quick Actions */}
      <section className="grid grid-cols-2 gap-3">
        <Link
          href="/app/bill"
          className="flex min-h-24 flex-col justify-between rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-950 shadow-xs transition hover:bg-emerald-100 active:bg-emerald-200"
        >
          <ReceiptIndianRupee className="h-6 w-6 text-emerald-700" />
          <div>
            <p className="text-base font-bold">{dict.dashboard.newBill}</p>
            <p className="text-xs text-emerald-800">
              {dict.dashboard.fastCheckout}
            </p>
          </div>
        </Link>

        <Link
          href="/app/reorder"
          className="flex min-h-24 flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 text-slate-900 shadow-xs transition hover:bg-slate-50 active:bg-slate-100"
        >
          <TrendingUp className="h-6 w-6 text-emerald-700" />
          <div>
            <p className="text-base font-bold">{dict.dashboard.reorderList}</p>
            <p className="text-xs text-slate-500">
              {dict.dashboard.demandForecast}
            </p>
          </div>
        </Link>
      </section>

      {/* Low Stock Widget */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="mb-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <AlertTriangle
              className={`h-5 w-5 ${
                lowStockItems.length > 0 ? "text-amber-600" : "text-emerald-700"
              }`}
            />
            <h2 className="text-base font-bold text-slate-900">
              {dict.dashboard.lowStock} ({lowStockItems.length})
            </h2>
          </div>
          <Link
            href="/app/reorder"
            className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:underline"
          >
            <span>{dict.dashboard.reorderPlan}</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {lowStockItems.length === 0 ? (
          <p className="text-sm text-slate-500">
            {dict.dashboard.allWellStocked}
          </p>
        ) : (
          <>
            <ul className="divide-y divide-slate-100">
              {lowStockItems.slice(0, 5).map((item) => (
                <li
                  key={item.id}
                  className="flex items-center justify-between gap-3 py-2.5 text-sm"
                >
                  <span className="truncate font-semibold text-slate-900">
                    {item.name}
                  </span>
                  <span className="shrink-0 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-bold text-amber-800">
                    {formatQty(item.stock_qty)} {item.unit}
                  </span>
                </li>
              ))}
            </ul>
            {lowStockItems.length > 5 && (
              <Link
                href="/app/inventory?filter=low"
                className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-amber-800 hover:underline"
              >
                <Package className="h-3.5 w-3.5" />
                <span>
                  {dict.dashboard.viewAllLowStock} ({lowStockItems.length})
                </span>
              </Link>
            )}
          </>
        )}
      </section>

      {/* Top Pending Udhaar Widget */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="mb-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <BookOpen className="h-5 w-5 text-amber-700" />
            <div>
              <h2 className="text-base font-bold text-slate-900">
                {dict.dashboard.topPendingUdhaar}
              </h2>
              <p className="text-xs text-slate-500">
                {dict.dashboard.totalDue}: {formatINR(totalPendingUdhaar)}
              </p>
            </div>
          </div>
          <Link
            href="/app/udhaar"
            className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:underline"
          >
            <span>{dict.dashboard.allKhata}</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {topUdhaar.length === 0 ? (
          <p className="text-sm text-slate-500">
            {dict.dashboard.noPendingUdhaar}
          </p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {topUdhaar.map(({ customer, due }) => (
              <li key={customer.id}>
                <Link
                  href={`/app/udhaar/${customer.id}`}
                  className="flex min-h-11 items-center justify-between gap-3 py-2.5 text-sm hover:bg-slate-50"
                >
                  <span className="truncate font-semibold text-slate-900">
                    {customer.name}
                  </span>
                  <span className="shrink-0 font-extrabold text-amber-700">
                    {formatINR(due)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Recent Bills */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-base font-bold text-slate-900">
            {dict.dashboard.recentBills}
          </h2>
          <Link
            href="/app/bill"
            className="text-xs font-semibold text-emerald-700 hover:underline"
          >
            {dict.dashboard.createBill}
          </Link>
        </div>

        {recentSales.length === 0 ? (
          <p className="py-2 text-sm text-slate-500">
            {dict.dashboard.noBillsYet}
          </p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {recentSales.map((sale) => (
              <li
                key={sale.id}
                className="flex items-center justify-between py-2.5 text-sm"
              >
                <div>
                  <p className="font-semibold text-slate-900">
                    {formatINR(sale.total_amount)}
                  </p>
                  <p className="text-xs text-slate-500">
                    {new Date(sale.created_at).toLocaleString(
                      lang === "hi" ? "hi-IN" : "en-IN",
                      {
                        day: "numeric",
                        month: "short",
                        hour: "2-digit",
                        minute: "2-digit",
                      }
                    )}
                  </p>
                </div>
                <span
                  className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                    sale.payment_type === "udhaar"
                      ? "bg-amber-100 text-amber-800"
                      : "bg-emerald-100 text-emerald-800"
                  }`}
                >
                  {sale.payment_type === "udhaar"
                    ? dict.dashboard.udhaar
                    : dict.dashboard.cashUpi}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

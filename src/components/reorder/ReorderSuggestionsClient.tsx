"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  TrendingUp,
  Copy,
  Check,
  Package,
  AlertCircle,
} from "lucide-react";
import { formatINR, formatQty } from "@/lib/format";
import { activeForecastModel, buildReorderForecasts } from "@/lib/forecast";
import type { Product, SaleItem } from "@/types/database";

interface ReorderSuggestionsClientProps {
  shopName: string;
  products: Product[];
  saleItems: Pick<SaleItem, "product_id" | "quantity" | "created_at">[];
}

export function ReorderSuggestionsClient({
  shopName,
  products,
  saleItems,
}: ReorderSuggestionsClientProps) {
  const [lookbackDays, setLookbackDays] = useState<7 | 14 | 30>(14);
  const [targetCoverDays, setTargetCoverDays] = useState<7 | 14>(7);
  const [filter, setFilter] = useState<"needed" | "all">("needed");
  const [copied, setCopied] = useState(false);

  const forecasts = useMemo(
    () =>
      buildReorderForecasts(products, saleItems, {
        lookbackDays,
        targetCoverDays,
      }),
    [products, saleItems, lookbackDays, targetCoverDays]
  );

  const neededItems = useMemo(
    () =>
      forecasts.filter(
        (f) => f.suggestedReorderQty > 0 || f.urgency !== "ok"
      ),
    [forecasts]
  );

  const totalEstimatedBudget = useMemo(
    () =>
      neededItems.reduce(
        (sum, f) => Math.round((sum + f.estimatedCost) * 100) / 100,
        0
      ),
    [neededItems]
  );

  const visibleForecasts = filter === "needed" ? neededItems : forecasts;

  async function handleCopyOrderList() {
    const orderLines = neededItems
      .filter((f) => f.suggestedReorderQty > 0)
      .map(
        (f, idx) =>
          `${idx + 1}. ${f.product.name} — ${formatQty(f.suggestedReorderQty)} ${f.product.unit}`
      );

    if (orderLines.length === 0) return;

    const text = [
      `Order List — ${shopName}`,
      `(${targetCoverDays}-day stock cover)`,
      "",
      ...orderLines,
      "",
      `Est. Total: ${formatINR(totalEstimatedBudget)}`,
    ].join("\n");

    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // Clipboard blocked on insecure context
    }
  }

  return (
    <div className="space-y-4">
      <div>
        <div className="flex items-center justify-between gap-2">
          <h1 className="text-xl font-bold text-slate-900">
            Reorder Suggestions
          </h1>
          <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-600">
            {activeForecastModel.name}
          </span>
        </div>
        <p className="text-xs text-slate-500">
          Per-product demand forecast from your sales history
        </p>
      </div>

      {/* Forecast Parameters */}
      <section className="grid grid-cols-2 gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs">
        <div>
          <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Sales Window
          </p>
          <div className="grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1">
            {([7, 14, 30] as const).map((days) => (
              <button
                key={days}
                type="button"
                onClick={() => setLookbackDays(days)}
                className={`min-h-9 rounded-lg text-xs font-bold transition ${
                  lookbackDays === days
                    ? "bg-white text-slate-900 shadow-xs"
                    : "text-slate-600"
                }`}
              >
                {days}d
              </button>
            ))}
          </div>
        </div>

        <div>
          <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Stock Cover
          </p>
          <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1">
            {([7, 14] as const).map((cover) => (
              <button
                key={cover}
                type="button"
                onClick={() => setTargetCoverDays(cover)}
                className={`min-h-9 rounded-lg text-xs font-bold transition ${
                  targetCoverDays === cover
                    ? "bg-white text-slate-900 shadow-xs"
                    : "text-slate-600"
                }`}
              >
                {cover}d
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Summary & Copy Order List */}
      <section className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-emerald-800">
              Suggested Reorder
            </p>
            <p className="mt-0.5 text-2xl font-extrabold text-emerald-950">
              {neededItems.length} item{neededItems.length === 1 ? "" : "s"}
            </p>
            <p className="text-xs text-emerald-900">
              Est. purchase cost: {formatINR(totalEstimatedBudget)}
            </p>
          </div>

          {neededItems.some((f) => f.suggestedReorderQty > 0) && (
            <button
              type="button"
              onClick={handleCopyOrderList}
              className="inline-flex min-h-12 shrink-0 items-center gap-1.5 rounded-xl bg-emerald-700 px-3.5 text-sm font-bold text-white shadow-xs hover:bg-emerald-800 active:bg-emerald-900"
            >
              {copied ? (
                <>
                  <Check className="h-4 w-4" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4" />
                  <span>Copy List</span>
                </>
              )}
            </button>
          )}
        </div>
      </section>

      {/* Filter Pills */}
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => setFilter("needed")}
          className={`min-h-11 rounded-full px-4 text-sm font-semibold transition ${
            filter === "needed"
              ? "bg-slate-900 text-white"
              : "border border-slate-200 bg-white text-slate-700"
          }`}
        >
          Reorder Needed ({neededItems.length})
        </button>
        <button
          type="button"
          onClick={() => setFilter("all")}
          className={`min-h-11 rounded-full px-4 text-sm font-semibold transition ${
            filter === "all"
              ? "bg-slate-900 text-white"
              : "border border-slate-200 bg-white text-slate-700"
          }`}
        >
          All Products ({forecasts.length})
        </button>
      </div>

      {/* Product Forecast Cards */}
      {products.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
          <Package className="mx-auto mb-2 h-8 w-8 text-slate-400" />
          <p className="text-sm font-semibold text-slate-700">
            No active products in inventory yet.
          </p>
          <Link
            href="/app/inventory"
            className="mt-3 inline-flex min-h-11 items-center rounded-xl bg-emerald-700 px-4 text-sm font-semibold text-white"
          >
            Add Products
          </Link>
        </div>
      ) : visibleForecasts.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center">
          <TrendingUp className="mx-auto mb-2 h-8 w-8 text-emerald-700" />
          <p className="text-sm font-bold text-slate-900">
            Stock looks healthy!
          </p>
          <p className="mt-1 text-xs text-slate-500">
            No items need reordering for a {targetCoverDays}-day cover right
            now.
          </p>
        </div>
      ) : (
        <ul className="space-y-3">
          {visibleForecasts.map((f) => {
            const badgeStyle =
              f.urgency === "critical"
                ? "bg-red-100 text-red-800"
                : f.urgency === "soon"
                  ? "bg-amber-100 text-amber-800"
                  : "bg-emerald-100 text-emerald-800";

            const badgeLabel =
              f.urgency === "critical"
                ? "Reorder Now"
                : f.urgency === "soon"
                  ? "Order Soon"
                  : "Healthy";

            return (
              <li
                key={f.product.id}
                className="space-y-2.5 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <h2 className="truncate text-base font-bold text-slate-900">
                      {f.product.name}
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {f.explanation}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-bold ${badgeStyle}`}
                  >
                    {badgeLabel}
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-2.5 text-xs">
                  <div>
                    <p className="text-slate-500">In Stock</p>
                    <p className="font-bold text-slate-900">
                      {formatQty(f.product.stock_qty)} {f.product.unit}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500">Avg / Day</p>
                    <p className="font-bold text-slate-900">
                      {formatQty(f.avgDailyDemand)} {f.product.unit}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500">Order Qty</p>
                    <p className="font-extrabold text-emerald-700">
                      {f.suggestedReorderQty > 0
                        ? `+${formatQty(f.suggestedReorderQty)} ${f.product.unit}`
                        : "0"}
                    </p>
                  </div>
                </div>

                {f.suggestedReorderQty > 0 && (
                  <div className="flex items-center justify-between text-xs text-slate-600">
                    <span>
                      Est. Cost ({formatINR(f.product.buy_price)}/
                      {f.product.unit}):{" "}
                      <strong className="text-slate-900">
                        {formatINR(f.estimatedCost)}
                      </strong>
                    </span>
                    <Link
                      href="/app/inventory"
                      className="font-semibold text-emerald-700 hover:underline"
                    >
                      Update Stock
                    </Link>
                  </div>
                )}

                {f.urgency === "critical" && f.avgDailyDemand === 0 && (
                  <div className="flex items-center gap-1.5 text-[11px] text-amber-800">
                    <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                    <span>
                      Triggered by low-stock threshold (no recent sales data)
                    </span>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

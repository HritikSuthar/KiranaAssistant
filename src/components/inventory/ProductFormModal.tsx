"use client";

import { useState } from "react";
import { X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { Product } from "@/types/database";

const UNIT_OPTIONS = [
  "pcs",
  "kg",
  "g",
  "L",
  "ml",
  "pack",
  "dozen",
  "box",
];

interface ProductFormModalProps {
  shopId: string;
  product: Product | null;
  onClose: () => void;
  onSaved: (saved: Product, isNew: boolean) => void;
}

export function ProductFormModal({
  shopId,
  product,
  onClose,
  onSaved,
}: ProductFormModalProps) {
  const isEditing = Boolean(product);

  const [name, setName] = useState(product?.name ?? "");
  const [unit, setUnit] = useState(product?.unit ?? "pcs");
  const [buyPrice, setBuyPrice] = useState(
    product ? String(product.buy_price) : ""
  );
  const [sellPrice, setSellPrice] = useState(
    product ? String(product.sell_price) : ""
  );
  const [stockQty, setStockQty] = useState(
    product ? String(product.stock_qty) : "0"
  );
  const [lowThreshold, setLowThreshold] = useState(
    product ? String(product.low_stock_threshold) : "5"
  );
  const [isActive, setIsActive] = useState(product?.is_active ?? true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    const trimmedName = name.trim();
    if (!trimmedName) {
      setError("Product name is required.");
      return;
    }

    const parsedBuy = Number(buyPrice || 0);
    const parsedSell = Number(sellPrice || 0);
    const parsedStock = Number(stockQty || 0);
    const parsedLow = Number(lowThreshold || 0);

    if (
      Number.isNaN(parsedBuy) ||
      parsedBuy < 0 ||
      Number.isNaN(parsedSell) ||
      parsedSell < 0 ||
      Number.isNaN(parsedStock) ||
      parsedStock < 0 ||
      Number.isNaN(parsedLow) ||
      parsedLow < 0
    ) {
      setError("Prices and quantities must be 0 or greater.");
      return;
    }

    setError(null);
    setSaving(true);

    try {
      const supabase = createClient();

      const payload = {
        shop_id: shopId,
        name: trimmedName,
        unit: unit.trim() || "pcs",
        buy_price: parsedBuy,
        sell_price: parsedSell,
        stock_qty: parsedStock,
        low_stock_threshold: parsedLow,
        is_active: isActive,
      };

      if (isEditing && product) {
        const { data, error: updateError } = await supabase
          .from("products")
          .update(payload)
          .eq("id", product.id)
          .eq("shop_id", shopId)
          .select("*")
          .single();

        if (updateError) {
          setError(updateError.message);
          setSaving(false);
          return;
        }

        onSaved(data as Product, false);
      } else {
        const { data, error: insertError } = await supabase
          .from("products")
          .insert(payload)
          .select("*")
          .single();

        if (insertError) {
          setError(insertError.message);
          setSaving(false);
          return;
        }

        onSaved(data as Product, true);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save product.");
      setSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="product-modal-title"
    >
      <div className="max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-white p-5 shadow-xl sm:rounded-2xl">
        <div className="mb-4 flex items-center justify-between">
          <h2
            id="product-modal-title"
            className="text-lg font-bold text-slate-900"
          >
            {isEditing ? "Edit Product" : "Add New Product"}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="flex h-11 w-11 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 active:bg-slate-200"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {error && (
          <div
            role="alert"
            className="mb-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm font-medium text-red-800"
          >
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="prod-name"
              className="mb-1 block text-sm font-semibold text-slate-700"
            >
              Product Name <span className="text-red-600">*</span>
            </label>
            <input
              id="prod-name"
              type="text"
              required
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Aashirvaad Atta 5kg"
              className="min-h-12 w-full rounded-xl border border-slate-300 px-3.5 text-base text-slate-900 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="prod-unit"
                className="mb-1 block text-sm font-semibold text-slate-700"
              >
                Unit
              </label>
              <select
                id="prod-unit"
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                className="min-h-12 w-full rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-900 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 focus:outline-none"
              >
                {UNIT_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="prod-stock"
                className="mb-1 block text-sm font-semibold text-slate-700"
              >
                Current Stock
              </label>
              <input
                id="prod-stock"
                type="number"
                inputMode="decimal"
                step="any"
                min="0"
                required
                value={stockQty}
                onChange={(e) => setStockQty(e.target.value)}
                className="min-h-12 w-full rounded-xl border border-slate-300 px-3.5 text-base text-slate-900 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="prod-buy"
                className="mb-1 block text-sm font-semibold text-slate-700"
              >
                Buy Price (₹)
              </label>
              <input
                id="prod-buy"
                type="number"
                inputMode="decimal"
                step="0.01"
                min="0"
                value={buyPrice}
                onChange={(e) => setBuyPrice(e.target.value)}
                placeholder="0"
                className="min-h-12 w-full rounded-xl border border-slate-300 px-3.5 text-base text-slate-900 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="prod-sell"
                className="mb-1 block text-sm font-semibold text-slate-700"
              >
                Sell Price (₹) <span className="text-red-600">*</span>
              </label>
              <input
                id="prod-sell"
                type="number"
                inputMode="decimal"
                step="0.01"
                min="0"
                required
                value={sellPrice}
                onChange={(e) => setSellPrice(e.target.value)}
                placeholder="0"
                className="min-h-12 w-full rounded-xl border border-slate-300 px-3.5 text-base text-slate-900 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="prod-low"
              className="mb-1 block text-sm font-semibold text-slate-700"
            >
              Low-Stock Alert Threshold
            </label>
            <input
              id="prod-low"
              type="number"
              inputMode="decimal"
              step="any"
              min="0"
              required
              value={lowThreshold}
              onChange={(e) => setLowThreshold(e.target.value)}
              className="min-h-12 w-full rounded-xl border border-slate-300 px-3.5 text-base text-slate-900 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 focus:outline-none"
            />
            <p className="mt-1 text-xs text-slate-500">
              Warn when stock drops to or below this quantity.
            </p>
          </div>

          {isEditing && (
            <label className="flex min-h-12 cursor-pointer items-center justify-between rounded-xl border border-slate-200 px-3.5 py-2">
              <span className="text-sm font-semibold text-slate-800">
                Show in Billing Screen
              </span>
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                className="h-5 w-5 accent-emerald-700"
              />
            </label>
          )}

          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-12 flex-1 rounded-xl border border-slate-300 bg-white px-4 text-base font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="min-h-12 flex-1 rounded-xl bg-emerald-700 px-4 text-base font-semibold text-white hover:bg-emerald-800 active:bg-emerald-900 disabled:opacity-60"
            >
              {saving ? "Saving..." : isEditing ? "Save Changes" : "Add Product"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

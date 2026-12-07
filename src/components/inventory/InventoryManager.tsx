"use client";

import { useMemo, useState } from "react";
import {
  Plus,
  Search,
  Pencil,
  Minus,
  AlertTriangle,
  PackageOpen,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { formatINR, formatQty } from "@/lib/format";
import { ProductFormModal } from "@/components/inventory/ProductFormModal";
import type { Product } from "@/types/database";

type FilterTab = "all" | "low" | "inactive";

interface InventoryManagerProps {
  shopId: string;
  initialProducts: Product[];
  initialFilter?: FilterTab;
}

export function InventoryManager({
  shopId,
  initialProducts,
  initialFilter = "all",
}: InventoryManagerProps) {
  const [products, setProducts] = useState<Product[]>(initialProducts);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<FilterTab>(initialFilter);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [adjustingId, setAdjustingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const lowStockCount = useMemo(
    () =>
      products.filter(
        (p) =>
          p.is_active &&
          Number(p.stock_qty) <= Number(p.low_stock_threshold)
      ).length,
    [products]
  );

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (filter === "low") {
        if (
          !p.is_active ||
          Number(p.stock_qty) > Number(p.low_stock_threshold)
        ) {
          return false;
        }
      } else if (filter === "inactive") {
        if (p.is_active) return false;
      } else {
        if (!p.is_active) return false;
      }

      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) || p.unit.toLowerCase().includes(q)
      );
    });
  }, [products, search, filter]);

  function openAddModal() {
    setEditingProduct(null);
    setIsModalOpen(true);
  }

  function openEditModal(product: Product) {
    setEditingProduct(product);
    setIsModalOpen(true);
  }

  function handleSaved(saved: Product, isNew: boolean) {
    setProducts((prev) => {
      if (isNew) {
        return [saved, ...prev];
      }
      return prev.map((p) => (p.id === saved.id ? saved : p));
    });
    setIsModalOpen(false);
    setEditingProduct(null);
  }

  async function adjustStock(product: Product, delta: number) {
    const nextQty = Math.max(0, Number(product.stock_qty) + delta);
    if (nextQty === Number(product.stock_qty)) return;

    setError(null);
    setAdjustingId(product.id);

    try {
      const supabase = createClient();
      const { data, error: updateError } = await supabase
        .from("products")
        .update({ stock_qty: nextQty })
        .eq("id", product.id)
        .eq("shop_id", shopId)
        .select("*")
        .single();

      if (updateError) {
        setError(updateError.message);
      } else if (data) {
        setProducts((prev) =>
          prev.map((p) => (p.id === product.id ? (data as Product) : p))
        );
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not update stock."
      );
    } finally {
      setAdjustingId(null);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Inventory</h1>
          <p className="text-xs text-slate-500">
            Manage items, prices, and low-stock alerts
          </p>
        </div>
        <button
          type="button"
          onClick={openAddModal}
          className="inline-flex min-h-12 items-center gap-1.5 rounded-xl bg-emerald-700 px-4 text-sm font-semibold text-white shadow-xs transition hover:bg-emerald-800 active:bg-emerald-900"
        >
          <Plus className="h-5 w-5" />
          <span>Add Item</span>
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm font-medium text-red-800"
        >
          {error}
        </div>
      )}

      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-3.5 h-5 w-5 -translate-y-1/2 text-slate-400" />
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search product name..."
          className="min-h-12 w-full rounded-xl border border-slate-300 bg-white pr-4 pl-11 text-base text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 focus:outline-none"
        />
      </div>

      <div className="flex gap-2 overflow-x-auto pb-1">
        <button
          type="button"
          onClick={() => setFilter("all")}
          className={`min-h-11 shrink-0 rounded-full px-4 text-sm font-semibold transition ${
            filter === "all"
              ? "bg-slate-900 text-white"
              : "border border-slate-200 bg-white text-slate-700"
          }`}
        >
          Active ({products.filter((p) => p.is_active).length})
        </button>
        <button
          type="button"
          onClick={() => setFilter("low")}
          className={`inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full px-4 text-sm font-semibold transition ${
            filter === "low"
              ? "bg-amber-600 text-white"
              : "border border-amber-200 bg-amber-50 text-amber-900"
          }`}
        >
          <AlertTriangle className="h-4 w-4" />
          <span>Low Stock ({lowStockCount})</span>
        </button>
        <button
          type="button"
          onClick={() => setFilter("inactive")}
          className={`min-h-11 shrink-0 rounded-full px-4 text-sm font-semibold transition ${
            filter === "inactive"
              ? "bg-slate-900 text-white"
              : "border border-slate-200 bg-white text-slate-700"
          }`}
        >
          Hidden ({products.filter((p) => !p.is_active).length})
        </button>
      </div>

      {filteredProducts.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
          <PackageOpen className="mx-auto mb-2 h-8 w-8 text-slate-400" />
          <p className="text-sm font-semibold text-slate-700">
            {search
              ? "No matching products found"
              : filter === "low"
                ? "No low-stock items right now"
                : "No products here yet"}
          </p>
          {filter === "all" && !search && (
            <button
              type="button"
              onClick={openAddModal}
              className="mt-4 inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-emerald-700 px-4 text-sm font-semibold text-white"
            >
              <Plus className="h-4 w-4" />
              <span>Add First Product</span>
            </button>
          )}
        </div>
      ) : (
        <ul className="space-y-3">
          {filteredProducts.map((product) => {
            const isLow =
              Number(product.stock_qty) <= Number(product.low_stock_threshold);
            const busy = adjustingId === product.id;

            return (
              <li
                key={product.id}
                className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="truncate text-base font-bold text-slate-900">
                        {product.name}
                      </h2>
                      {isLow && product.is_active && (
                        <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-800">
                          Low Stock
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-sm text-slate-700">
                      Sell:{" "}
                      <span className="font-bold text-emerald-700">
                        {formatINR(product.sell_price)}
                      </span>{" "}
                      / {product.unit}
                      <span className="mx-1.5 text-slate-300">•</span>
                      Buy: {formatINR(product.buy_price)}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => openEditModal(product)}
                    aria-label={`Edit ${product.name}`}
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 active:bg-slate-100"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                </div>

                <div className="mt-3 flex items-center justify-between gap-3 border-t border-slate-100 pt-3">
                  <div>
                    <p className="text-xs text-slate-500">
                      Stock (alert ≤ {formatQty(product.low_stock_threshold)})
                    </p>
                    <p
                      className={`text-base font-bold ${
                        isLow ? "text-amber-700" : "text-slate-900"
                      }`}
                    >
                      {formatQty(product.stock_qty)} {product.unit}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={busy || Number(product.stock_qty) <= 0}
                      onClick={() => adjustStock(product, -1)}
                      aria-label={`Decrease stock for ${product.name}`}
                      className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-300 bg-white text-slate-800 hover:bg-slate-50 active:bg-slate-100 disabled:opacity-40"
                    >
                      <Minus className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => adjustStock(product, 1)}
                      aria-label={`Increase stock for ${product.name}`}
                      className="flex h-11 w-11 items-center justify-center rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 active:bg-emerald-200 disabled:opacity-40"
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {isModalOpen && (
        <ProductFormModal
          shopId={shopId}
          product={editingProduct}
          onClose={() => {
            setIsModalOpen(false);
            setEditingProduct(null);
          }}
          onSaved={handleSaved}
        />
      )}
    </div>
  );
}

"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Search,
  Plus,
  Minus,
  Trash2,
  CheckCircle2,
  UserPlus,
  ShoppingBag,
  MessageCircle,
  ExternalLink,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { formatINR, formatQty } from "@/lib/format";
import { normalizeIndianPhone, formatPhoneDisplay } from "@/lib/phone";
import { buildBillMessage } from "@/lib/whatsapp-templates";
import { sendWhatsApp } from "@/lib/whatsapp";
import { SharePdfButton } from "@/components/bill/SharePdfButton";
import { useLanguage } from "@/lib/i18n/LanguageProvider";
import type {
  Customer,
  MessageLanguage,
  PaymentType,
  Product,
  PublicBillData,
} from "@/types/database";

interface CartItem {
  product: Product;
  quantity: number;
}

interface CompletedReceipt {
  saleId: string;
  publicToken: string;
  totalAmount: number;
  paymentType: PaymentType;
  customerId: string | null;
  customerName: string | null;
  customerPhone: string | null;
  itemCount: number;
  billData: PublicBillData;
}

interface FastBillingProps {
  shopId: string;
  shopName: string;
  shopCity: string | null;
  shopPhone: string | null;
  initialProducts: Product[];
  initialCustomers: Customer[];
}

export function FastBilling({
  shopId,
  shopName,
  shopCity,
  shopPhone,
  initialProducts,
  initialCustomers,
}: FastBillingProps) {
  const router = useRouter();
  const { language: appLanguage } = useLanguage();
  const [products, setProducts] = useState<Product[]>(initialProducts);
  const [customers, setCustomers] = useState<Customer[]>(initialCustomers);
  const [search, setSearch] = useState("");
  const [cart, setCart] = useState<Record<string, CartItem>>({});
  const [paymentType, setPaymentType] = useState<PaymentType>("cash");
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>("");
  const [notes, setNotes] = useState("");

  // Inline quick-add customer
  const [showAddCustomer, setShowAddCustomer] = useState(false);
  const [newCustomerName, setNewCustomerName] = useState("");
  const [newCustomerPhone, setNewCustomerPhone] = useState("");
  const [savingCustomer, setSavingCustomer] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [sendingWa, setSendingWa] = useState(false);
  const [waLang, setWaLang] = useState<MessageLanguage>(appLanguage);
  const [error, setError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<CompletedReceipt | null>(null);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return products;
    return products.filter(
      (p) =>
        p.name.toLowerCase().includes(q) || p.unit.toLowerCase().includes(q)
    );
  }, [products, search]);

  const cartItems = useMemo(() => Object.values(cart), [cart]);

  const totalAmount = useMemo(
    () =>
      cartItems.reduce(
        (sum, item) =>
          sum +
          Math.round(item.quantity * Number(item.product.sell_price) * 100) /
            100,
        0
      ),
    [cartItems]
  );

  function addToCart(product: Product) {
    setError(null);
    setReceipt(null);

    setCart((prev) => {
      const existing = prev[product.id];
      const currentQty = existing?.quantity ?? 0;
      const available = Number(product.stock_qty);
      if (currentQty + 1 > available) {
        setError(
          `Only ${formatQty(available)} ${product.unit} of ${product.name} in stock.`
        );
        return prev;
      }
      return {
        ...prev,
        [product.id]: {
          product,
          quantity: currentQty + 1,
        },
      };
    });
  }

  function updateQuantity(productId: string, nextQty: number) {
    setError(null);
    setCart((prev) => {
      const existing = prev[productId];
      if (!existing) return prev;

      if (nextQty <= 0) {
        const copy = { ...prev };
        delete copy[productId];
        return copy;
      }

      const available = Number(existing.product.stock_qty);
      if (nextQty > available) {
        setError(
          `Only ${formatQty(available)} ${existing.product.unit} of ${existing.product.name} in stock.`
        );
        return prev;
      }

      return {
        ...prev,
        [productId]: {
          ...existing,
          quantity: nextQty,
        },
      };
    });
  }

  async function handleAddCustomer(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const trimmedName = newCustomerName.trim();
    if (!trimmedName) {
      setError("Customer name is required.");
      return;
    }

    const phoneRes = normalizeIndianPhone(newCustomerPhone);
    if (!phoneRes.ok) {
      setError(phoneRes.error);
      return;
    }

    setError(null);
    setSavingCustomer(true);

    try {
      const supabase = createClient();
      const { data, error: insertError } = await supabase
        .from("customers")
        .insert({
          shop_id: shopId,
          name: trimmedName,
          phone: phoneRes.value,
        })
        .select("*")
        .single();

      if (insertError) {
        setError(insertError.message);
        setSavingCustomer(false);
        return;
      }

      const created = data as Customer;
      setCustomers((prev) =>
        [...prev, created].sort((a, b) => a.name.localeCompare(b.name))
      );
      setSelectedCustomerId(created.id);
      setNewCustomerName("");
      setNewCustomerPhone("");
      setShowAddCustomer(false);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not add customer."
      );
    } finally {
      setSavingCustomer(false);
    }
  }

  async function handleCheckout() {
    if (cartItems.length === 0) {
      setError("Add at least one item to the bill.");
      return;
    }

    if (paymentType === "udhaar" && !selectedCustomerId) {
      setError("Please select or add a customer for an Udhaar bill.");
      return;
    }

    setError(null);
    setSubmitting(true);

    try {
      const supabase = createClient();
      const payloadItems = cartItems.map((item) => ({
        product_id: item.product.id,
        quantity: item.quantity,
        unit_price: Number(item.product.sell_price),
      }));

      const { data, error: rpcError } = await supabase.rpc(
        "create_sale_with_stock_update",
        {
          p_shop_id: shopId,
          p_payment_type: paymentType,
          p_customer_id: selectedCustomerId || null,
          p_notes: notes.trim() || null,
          p_items: payloadItems,
        }
      );

      if (rpcError) {
        setError(rpcError.message);
        setSubmitting(false);
        return;
      }

      const deductedMap = new Map(
        cartItems.map((item) => [item.product.id, item.quantity])
      );
      setProducts((prev) =>
        prev.map((p) => {
          const used = deductedMap.get(p.id);
          if (!used) return p;
          return {
            ...p,
            stock_qty: Math.max(0, Number(p.stock_qty) - used),
          };
        })
      );

      const selectedCustomer = customers.find(
        (c) => c.id === selectedCustomerId
      );

      const result = data as {
        sale_id: string;
        public_token: string;
        total_amount: number;
        payment_type: PaymentType;
        created_at: string;
      };

      const billData: PublicBillData = {
        bill_id: result.sale_id,
        shop_name: shopName,
        shop_city: shopCity,
        shop_phone: shopPhone,
        payment_type: result.payment_type,
        total_amount: Number(result.total_amount),
        created_at: result.created_at ?? new Date().toISOString(),
        items: cartItems.map((item) => ({
          product_name: item.product.name,
          unit: item.product.unit,
          quantity: item.quantity,
          unit_price: Number(item.product.sell_price),
          line_total:
            Math.round(item.quantity * Number(item.product.sell_price) * 100) /
            100,
        })),
      };

      setReceipt({
        saleId: result.sale_id,
        publicToken: result.public_token,
        totalAmount: Number(result.total_amount),
        paymentType: result.payment_type,
        customerId: selectedCustomer?.id ?? null,
        customerName: selectedCustomer?.name ?? null,
        customerPhone: selectedCustomer?.phone ?? null,
        itemCount: cartItems.length,
        billData,
      });

      setCart({});
      setNotes("");
      setPaymentType("cash");
      setSelectedCustomerId("");
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not complete bill."
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSendReceiptWhatsApp() {
    if (!receipt) return;
    setError(null);
    setSendingWa(true);

    try {
      const billUrl = `${window.location.origin}/b/${receipt.publicToken}`;
      const text = buildBillMessage({
        language: waLang,
        shopName,
        customerName: receipt.customerName,
        totalAmount: receipt.totalAmount,
        paymentType: receipt.paymentType,
        billDate: receipt.billData.created_at,
        billUrl,
      });

      await sendWhatsApp({
        shopId,
        customerId: receipt.customerId,
        phone: receipt.customerPhone,
        messageType: "bill",
        language: waLang,
        text,
        saleId: receipt.saleId,
      });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not open WhatsApp."
      );
    } finally {
      setSendingWa(false);
    }
  }

  if (products.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
        <ShoppingBag className="mx-auto mb-3 h-9 w-9 text-slate-400" />
        <h1 className="text-lg font-bold text-slate-900">
          Add products to start billing
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Your catalog is empty. Add items and stock in Inventory first.
        </p>
        <Link
          href="/app/inventory"
          className="mt-4 inline-flex min-h-12 items-center justify-center rounded-xl bg-emerald-700 px-5 text-base font-semibold text-white"
        >
          Go to Inventory
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-slate-900">Fast Billing</h1>
        <p className="text-xs text-slate-500">
          Tap items to add • Stock deducts automatically
        </p>
      </div>

      {receipt && (
        <section className="space-y-3 rounded-2xl border border-emerald-300 bg-emerald-50 p-4">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-emerald-700" />
            <div className="min-w-0 flex-1">
              <p className="text-base font-bold text-emerald-950">
                Bill Saved — {formatINR(receipt.totalAmount)}
              </p>
              <p className="mt-0.5 text-sm text-emerald-900">
                {receipt.paymentType === "udhaar"
                  ? `Udhaar added for ${receipt.customerName ?? "customer"}`
                  : "Cash payment recorded"}{" "}
                • {receipt.itemCount} item{receipt.itemCount === 1 ? "" : "s"}
              </p>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 rounded-xl bg-white/80 px-3 py-2">
            <span className="text-xs font-semibold text-slate-700">
              WhatsApp language
            </span>
            <div className="grid grid-cols-2 rounded-lg bg-slate-100 p-0.5">
              <button
                type="button"
                onClick={() => setWaLang("en")}
                className={`min-h-8 rounded-md px-3 text-xs font-bold ${
                  waLang === "en"
                    ? "bg-white text-slate-900 shadow-xs"
                    : "text-slate-600"
                }`}
              >
                English
              </button>
              <button
                type="button"
                onClick={() => setWaLang("hi")}
                className={`min-h-8 rounded-md px-3 text-xs font-bold ${
                  waLang === "hi"
                    ? "bg-white text-slate-900 shadow-xs"
                    : "text-slate-600"
                }`}
              >
                हिंदी
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <button
              type="button"
              disabled={sendingWa}
              onClick={handleSendReceiptWhatsApp}
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
            >
              <MessageCircle className="h-4 w-4" />
              <span>{sendingWa ? "Opening..." : "Send on WhatsApp"}</span>
            </button>

            <SharePdfButton bill={receipt.billData} />
          </div>

          <div className="flex items-center justify-between pt-1">
            <Link
              href={`/b/${receipt.publicToken}`}
              target="_blank"
              className="inline-flex min-h-10 items-center gap-1.5 text-xs font-semibold text-emerald-900 hover:underline"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span>View Public Bill</span>
            </Link>

            <button
              type="button"
              onClick={() => setReceipt(null)}
              className="min-h-10 rounded-xl border border-emerald-300 bg-white px-4 text-xs font-bold text-emerald-900 hover:bg-emerald-100"
            >
              New Bill
            </button>
          </div>
        </section>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm font-medium text-red-800"
        >
          {error}
        </div>
      )}

      {/* Search Products */}
      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-3.5 h-5 w-5 -translate-y-1/2 text-slate-400" />
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search product to add..."
          className="min-h-12 w-full rounded-xl border border-slate-300 bg-white pr-4 pl-11 text-base text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 focus:outline-none"
        />
      </div>

      {/* Product Tap List */}
      <section aria-label="Products" className="space-y-2">
        {filteredProducts.length === 0 ? (
          <p className="rounded-xl border border-slate-200 bg-white p-4 text-center text-sm text-slate-500">
            No products matching &ldquo;{search}&rdquo;.
          </p>
        ) : (
          filteredProducts.map((product) => {
            const inCartQty = cart[product.id]?.quantity ?? 0;
            const available = Number(product.stock_qty);
            const outOfStock = available <= 0;

            return (
              <div
                key={product.id}
                className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-base font-bold text-slate-900">
                    {product.name}
                  </p>
                  <p className="text-sm text-slate-600">
                    <span className="font-bold text-emerald-700">
                      {formatINR(product.sell_price)}
                    </span>{" "}
                    / {product.unit}
                    <span className="mx-1.5 text-slate-300">•</span>
                    <span
                      className={
                        outOfStock
                          ? "font-semibold text-red-600"
                          : "text-slate-500"
                      }
                    >
                      {outOfStock
                        ? "Out of stock"
                        : `${formatQty(available)} left`}
                    </span>
                  </p>
                </div>

                {inCartQty > 0 ? (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        updateQuantity(product.id, inCartQty - 1)
                      }
                      aria-label={`Remove one ${product.name}`}
                      className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-300 bg-white text-slate-800 active:bg-slate-100"
                    >
                      <Minus className="h-4 w-4" />
                    </button>
                    <span className="min-w-8 text-center text-base font-bold text-slate-900">
                      {formatQty(inCartQty)}
                    </span>
                    <button
                      type="button"
                      disabled={inCartQty + 1 > available}
                      onClick={() => addToCart(product)}
                      aria-label={`Add one more ${product.name}`}
                      className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-700 text-white active:bg-emerald-800 disabled:opacity-40"
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={outOfStock}
                    onClick={() => addToCart(product)}
                    className="inline-flex min-h-11 shrink-0 items-center gap-1 rounded-xl bg-emerald-700 px-4 text-sm font-semibold text-white transition hover:bg-emerald-800 active:bg-emerald-900 disabled:bg-slate-200 disabled:text-slate-500"
                  >
                    <Plus className="h-4 w-4" />
                    <span>Add</span>
                  </button>
                )}
              </div>
            );
          })
        )}
      </section>

      {/* Current Bill Cart & Checkout */}
      {cartItems.length > 0 && (
        <section className="space-y-4 rounded-2xl border-2 border-emerald-700 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h2 className="text-base font-bold text-slate-900">
              Current Bill ({cartItems.length} item
              {cartItems.length === 1 ? "" : "s"})
            </h2>
            <span className="text-lg font-extrabold text-emerald-700">
              {formatINR(totalAmount)}
            </span>
          </div>

          <ul className="divide-y divide-slate-100">
            {cartItems.map(({ product, quantity }) => (
              <li
                key={product.id}
                className="flex items-center justify-between gap-2 py-2.5"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold text-slate-900">
                    {product.name}
                  </p>
                  <p className="text-xs text-slate-500">
                    {formatQty(quantity)} {product.unit} ×{" "}
                    {formatINR(product.sell_price)} ={" "}
                    <span className="font-semibold text-slate-800">
                      {formatINR(quantity * Number(product.sell_price))}
                    </span>
                  </p>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => updateQuantity(product.id, quantity - 1)}
                    aria-label={`Decrease ${product.name}`}
                    className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 text-slate-700"
                  >
                    <Minus className="h-4 w-4" />
                  </button>
                  <input
                    type="number"
                    inputMode="decimal"
                    step="any"
                    min="0"
                    max={Number(product.stock_qty)}
                    value={quantity}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      if (!Number.isNaN(val)) {
                        updateQuantity(product.id, val);
                      }
                    }}
                    aria-label={`Quantity for ${product.name}`}
                    className="h-10 w-14 rounded-lg border border-slate-200 text-center text-sm font-bold text-slate-900 focus:border-emerald-600 focus:outline-none"
                  />
                  <button
                    type="button"
                    disabled={quantity + 1 > Number(product.stock_qty)}
                    onClick={() => updateQuantity(product.id, quantity + 1)}
                    aria-label={`Increase ${product.name}`}
                    className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 text-slate-700 disabled:opacity-40"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => updateQuantity(product.id, 0)}
                    aria-label={`Remove ${product.name}`}
                    className="flex h-10 w-10 items-center justify-center rounded-lg text-red-600 hover:bg-red-50"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </li>
            ))}
          </ul>

          {/* Payment Type Toggle */}
          <div className="space-y-2">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Payment Type
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setPaymentType("cash")}
                className={`min-h-12 rounded-xl border-2 text-base font-bold transition ${
                  paymentType === "cash"
                    ? "border-emerald-700 bg-emerald-50 text-emerald-900"
                    : "border-slate-200 bg-white text-slate-600"
                }`}
              >
                Cash / UPI
              </button>
              <button
                type="button"
                onClick={() => setPaymentType("udhaar")}
                className={`min-h-12 rounded-xl border-2 text-base font-bold transition ${
                  paymentType === "udhaar"
                    ? "border-amber-600 bg-amber-50 text-amber-950"
                    : "border-slate-200 bg-white text-slate-600"
                }`}
              >
                Udhaar (Credit)
              </button>
            </div>
          </div>

          {/* Customer Selector */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label
                htmlFor="bill-customer"
                className="text-xs font-bold uppercase tracking-wider text-slate-500"
              >
                Customer{" "}
                {paymentType === "udhaar" ? "(Required)" : "(Optional)"}
              </label>
              <button
                type="button"
                onClick={() => setShowAddCustomer((v) => !v)}
                className="inline-flex min-h-9 items-center gap-1 text-xs font-semibold text-emerald-700 hover:underline"
              >
                <UserPlus className="h-3.5 w-3.5" />
                <span>{showAddCustomer ? "Close" : "+ New Customer"}</span>
              </button>
            </div>

            {showAddCustomer && (
              <form
                onSubmit={handleAddCustomer}
                className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3"
              >
                <input
                  type="text"
                  required
                  value={newCustomerName}
                  onChange={(e) => setNewCustomerName(e.target.value)}
                  placeholder="Customer name (e.g. Ramesh Verma)"
                  className="min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-base text-slate-900"
                />
                <input
                  type="tel"
                  inputMode="tel"
                  value={newCustomerPhone}
                  onChange={(e) => setNewCustomerPhone(e.target.value)}
                  placeholder="10-digit mobile (e.g. 9876543210)"
                  className="min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-base text-slate-900"
                />
                <button
                  type="submit"
                  disabled={savingCustomer}
                  className="min-h-11 w-full rounded-lg bg-slate-900 px-3 text-sm font-semibold text-white disabled:opacity-60"
                >
                  {savingCustomer ? "Adding..." : "Save Customer"}
                </button>
              </form>
            )}

            <select
              id="bill-customer"
              value={selectedCustomerId}
              onChange={(e) => setSelectedCustomerId(e.target.value)}
              className="min-h-12 w-full rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-900 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 focus:outline-none"
            >
              <option value="">
                {paymentType === "udhaar"
                  ? "Select customer for Udhaar..."
                  : "Walk-in customer (optional)"}
              </option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                  {c.phone ? ` (${formatPhoneDisplay(c.phone)})` : ""}
                </option>
              ))}
            </select>
          </div>

          <div>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Optional note (e.g. UPI, delivery)..."
              className="min-h-11 w-full rounded-xl border border-slate-200 px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none"
            />
          </div>

          <button
            type="button"
            disabled={submitting}
            onClick={handleCheckout}
            className={`min-h-13 w-full rounded-xl px-4 py-3 text-base font-bold text-white shadow-xs transition disabled:opacity-60 ${
              paymentType === "udhaar"
                ? "bg-amber-600 hover:bg-amber-700 active:bg-amber-800"
                : "bg-emerald-700 hover:bg-emerald-800 active:bg-emerald-900"
            }`}
          >
            {submitting
              ? "Saving Bill..."
              : `Complete ${paymentType === "udhaar" ? "Udhaar" : "Cash"} Bill • ${formatINR(totalAmount)}`}
          </button>
        </section>
      )}
    </div>
  );
}

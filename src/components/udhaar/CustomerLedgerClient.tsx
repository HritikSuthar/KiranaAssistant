"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Phone,
  Pencil,
  Plus,
  MessageCircle,
  ExternalLink,
  Calendar,
  History,
  ReceiptText,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { formatINR } from "@/lib/format";
import { formatPhoneDisplay, normalizeIndianPhone } from "@/lib/phone";
import { computeCustomerBalance, computePendingBills } from "@/lib/udhaar";
import {
  buildBillMessage,
  buildPendingStatementMessage,
  buildPurchasedItemsMessage,
} from "@/lib/whatsapp-templates";
import { sendWhatsApp } from "@/lib/whatsapp";
import { SharePdfButton } from "@/components/bill/SharePdfButton";
import { useLanguage } from "@/lib/i18n/LanguageProvider";
import type {
  Customer,
  LedgerEntry,
  LedgerEntryType,
  MessageLanguage,
  MessageLog,
  PublicBillData,
  Sale,
  SaleItem,
} from "@/types/database";

export interface SaleWithItems extends Sale {
  items: SaleItem[];
}

interface CustomerLedgerClientProps {
  shopId: string;
  shopName: string;
  shopCity: string | null;
  shopPhone: string | null;
  initialCustomer: Customer;
  initialEntries: LedgerEntry[];
  initialSales: SaleWithItems[];
  initialMessages: MessageLog[];
  defaultFromDate: string;
  defaultToDate: string;
}

function getMessageTypeLabel(type: MessageLog["message_type"]): string {
  if (type === "bill") return "Bill Sent";
  if (type === "pending_statement") return "Pending Statement";
  return "Purchased Items";
}

export function CustomerLedgerClient({
  shopId,
  shopName,
  shopCity,
  shopPhone,
  initialCustomer,
  initialEntries,
  initialSales,
  initialMessages,
  defaultFromDate,
  defaultToDate,
}: CustomerLedgerClientProps) {
  const router = useRouter();
  const { language: appLanguage } = useLanguage();
  const [customer, setCustomer] = useState<Customer>(initialCustomer);
  const [entries, setEntries] = useState<LedgerEntry[]>(initialEntries);
  const [messages, setMessages] = useState<MessageLog[]>(initialMessages);

  // Edit phone state
  const [editingPhone, setEditingPhone] = useState(false);
  const [phoneInput, setPhoneInput] = useState(initialCustomer.phone ?? "");
  const [savingPhone, setSavingPhone] = useState(false);

  // Add ledger entry state
  const [entryFormType, setEntryFormType] = useState<LedgerEntryType | null>(
    null
  );
  const [entryAmount, setEntryAmount] = useState("");
  const [entryNote, setEntryNote] = useState("");
  const [savingEntry, setSavingEntry] = useState(false);

  // WhatsApp & date range state
  const [waLang, setWaLang] = useState<MessageLanguage>(appLanguage);
  const [fromDate, setFromDate] = useState(defaultFromDate);
  const [toDate, setToDate] = useState(defaultToDate);
  const [sendingKey, setSendingKey] = useState<string | null>(null);

  const [error, setError] = useState<string | null>(null);

  const { totalCredit, totalPaid, netDue, entriesWithBalance } = useMemo(
    () => computeCustomerBalance(entries),
    [entries]
  );

  const pendingBills = useMemo(
    () => computePendingBills(initialSales, totalPaid),
    [initialSales, totalPaid]
  );

  const saleById = useMemo(() => {
    const map = new Map<string, SaleWithItems>();
    for (const s of initialSales) {
      map.set(s.id, s);
    }
    return map;
  }, [initialSales]);

  // Purchased items aggregation for chosen date range
  const purchasedSummary = useMemo(() => {
    const fromMs = new Date(`${fromDate}T00:00:00`).getTime();
    const toMs = new Date(`${toDate}T23:59:59.999`).getTime();

    const itemMap = new Map<
      string,
      { productName: string; unit: string; quantity: number; lineTotal: number }
    >();
    let grandTotal = 0;

    for (const sale of initialSales) {
      const saleMs = new Date(sale.created_at).getTime();
      if (saleMs < fromMs || saleMs > toMs) continue;

      for (const item of sale.items) {
        const key = `${item.product_name}__${item.unit}`;
        const existing = itemMap.get(key);
        const qty = Number(item.quantity) || 0;
        const total = Number(item.line_total) || 0;
        grandTotal += total;

        if (existing) {
          existing.quantity = Math.round((existing.quantity + qty) * 1000) / 1000;
          existing.lineTotal = Math.round((existing.lineTotal + total) * 100) / 100;
        } else {
          itemMap.set(key, {
            productName: item.product_name,
            unit: item.unit,
            quantity: qty,
            lineTotal: total,
          });
        }
      }
    }

    return {
      items: Array.from(itemMap.values()).sort((a, b) =>
        a.productName.localeCompare(b.productName)
      ),
      grandTotal: Math.round(grandTotal * 100) / 100,
    };
  }, [initialSales, fromDate, toDate]);

  async function handleSavePhone(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const res = normalizeIndianPhone(phoneInput);
    if (!res.ok) {
      setError(res.error);
      return;
    }

    setError(null);
    setSavingPhone(true);
    try {
      const supabase = createClient();
      const { data, error: updErr } = await supabase
        .from("customers")
        .update({ phone: res.value })
        .eq("id", customer.id)
        .eq("shop_id", shopId)
        .select("*")
        .single();

      if (updErr) {
        setError(updErr.message);
        setSavingPhone(false);
        return;
      }

      setCustomer(data as Customer);
      setEditingPhone(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update phone.");
    } finally {
      setSavingPhone(false);
    }
  }

  async function handleAddLedgerEntry(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!entryFormType) return;

    const amount = Number(entryAmount);
    if (Number.isNaN(amount) || amount <= 0) {
      setError("Enter an amount greater than 0.");
      return;
    }

    setError(null);
    setSavingEntry(true);
    try {
      const supabase = createClient();
      const { data, error: insErr } = await supabase
        .from("ledger_entries")
        .insert({
          shop_id: shopId,
          customer_id: customer.id,
          entry_type: entryFormType,
          amount: Math.round(amount * 100) / 100,
          note:
            entryNote.trim() ||
            (entryFormType === "payment_received"
              ? "Payment received"
              : "Manual credit"),
        })
        .select("*")
        .single();

      if (insErr) {
        setError(insErr.message);
        setSavingEntry(false);
        return;
      }

      setEntries((prev) => [...prev, data as LedgerEntry]);
      setEntryAmount("");
      setEntryNote("");
      setEntryFormType(null);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save entry.");
    } finally {
      setSavingEntry(false);
    }
  }

  async function handleSendPendingStatement() {
    setError(null);
    setSendingKey("statement");
    try {
      const origin = window.location.origin;
      const text = buildPendingStatementMessage({
        language: waLang,
        shopName,
        customerName: customer.name,
        totalDue: netDue,
        pendingBills: pendingBills.map((pb) => ({
          createdAt: pb.sale.created_at,
          totalAmount: Number(pb.sale.total_amount),
          dueAmount: pb.dueAmount,
          billUrl: `${origin}/b/${pb.sale.public_token}`,
        })),
      });

      const { logEntry } = await sendWhatsApp({
        shopId,
        customerId: customer.id,
        phone: customer.phone,
        messageType: "pending_statement",
        language: waLang,
        text,
      });

      if (logEntry) {
        setMessages((prev) => [logEntry, ...prev]);
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not send statement."
      );
    } finally {
      setSendingKey(null);
    }
  }

  async function handleSendPurchasedItems() {
    if (purchasedSummary.items.length === 0) {
      setError("No purchased items found in the selected date range.");
      return;
    }

    setError(null);
    setSendingKey("purchased");
    try {
      const text = buildPurchasedItemsMessage({
        language: waLang,
        shopName,
        customerName: customer.name,
        fromDate: `${fromDate}T00:00:00`,
        toDate: `${toDate}T00:00:00`,
        items: purchasedSummary.items,
        grandTotal: purchasedSummary.grandTotal,
      });

      const { logEntry } = await sendWhatsApp({
        shopId,
        customerId: customer.id,
        phone: customer.phone,
        messageType: "purchased_items",
        language: waLang,
        text,
      });

      if (logEntry) {
        setMessages((prev) => [logEntry, ...prev]);
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not send item summary."
      );
    } finally {
      setSendingKey(null);
    }
  }

  async function handleSendSingleBill(sale: Sale) {
    setError(null);
    setSendingKey(`bill-${sale.id}`);
    try {
      const billUrl = `${window.location.origin}/b/${sale.public_token}`;
      const text = buildBillMessage({
        language: waLang,
        shopName,
        customerName: customer.name,
        totalAmount: Number(sale.total_amount),
        paymentType: sale.payment_type,
        billDate: sale.created_at,
        billUrl,
      });

      const { logEntry } = await sendWhatsApp({
        shopId,
        customerId: customer.id,
        phone: customer.phone,
        messageType: "bill",
        language: waLang,
        text,
        saleId: sale.id,
      });

      if (logEntry) {
        setMessages((prev) => [logEntry, ...prev]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send bill.");
    } finally {
      setSendingKey(null);
    }
  }

  function toPublicBillData(sale: SaleWithItems): PublicBillData {
    return {
      bill_id: sale.id,
      shop_name: shopName,
      shop_city: shopCity,
      shop_phone: shopPhone,
      payment_type: sale.payment_type,
      total_amount: Number(sale.total_amount),
      created_at: sale.created_at,
      items: sale.items.map((i) => ({
        product_name: i.product_name,
        unit: i.unit,
        quantity: Number(i.quantity),
        unit_price: Number(i.unit_price),
        line_total: Number(i.line_total),
      })),
    };
  }

  return (
    <div className="space-y-5">
      {/* Back + Customer Header */}
      <div className="space-y-2">
        <Link
          href="/app/udhaar"
          className="inline-flex min-h-10 items-center gap-1.5 text-sm font-semibold text-emerald-700 hover:underline"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>All Udhaar Customers</span>
        </Link>

        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h1 className="truncate text-2xl font-bold text-slate-900">
              {customer.name}
            </h1>
            <div className="mt-1 flex items-center gap-2 text-sm text-slate-600">
              <Phone className="h-4 w-4 shrink-0 text-slate-400" />
              <span>
                {customer.phone
                  ? formatPhoneDisplay(customer.phone)
                  : "No WhatsApp number"}
              </span>
              <button
                type="button"
                onClick={() => {
                  setPhoneInput(customer.phone ?? "");
                  setEditingPhone((v) => !v);
                }}
                className="inline-flex min-h-8 items-center gap-1 rounded-lg px-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-50"
              >
                <Pencil className="h-3.5 w-3.5" />
                <span>{customer.phone ? "Edit" : "Add"}</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {editingPhone && (
        <form
          onSubmit={handleSavePhone}
          className="flex gap-2 rounded-2xl border border-slate-200 bg-white p-3"
        >
          <input
            type="tel"
            inputMode="tel"
            value={phoneInput}
            onChange={(e) => setPhoneInput(e.target.value)}
            placeholder="10-digit mobile (e.g. 9876543210)"
            className="min-h-11 flex-1 rounded-xl border border-slate-300 px-3 text-base text-slate-900"
          />
          <button
            type="submit"
            disabled={savingPhone}
            className="min-h-11 rounded-xl bg-emerald-700 px-4 text-sm font-semibold text-white disabled:opacity-60"
          >
            {savingPhone ? "..." : "Save"}
          </button>
        </form>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm font-medium text-red-800"
        >
          {error}
        </div>
      )}

      {/* Balance Summary */}
      <section className="grid grid-cols-3 gap-2.5">
        <div className="rounded-2xl border border-slate-200 bg-white p-3">
          <p className="text-[11px] font-bold uppercase text-slate-500">
            Credit
          </p>
          <p className="mt-0.5 text-base font-bold text-slate-900">
            {formatINR(totalCredit)}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-3">
          <p className="text-[11px] font-bold uppercase text-slate-500">
            Received
          </p>
          <p className="mt-0.5 text-base font-bold text-emerald-700">
            {formatINR(totalPaid)}
          </p>
        </div>
        <div
          className={`rounded-2xl border p-3 ${
            netDue > 0.005
              ? "border-amber-300 bg-amber-50"
              : "border-emerald-200 bg-emerald-50"
          }`}
        >
          <p className="text-[11px] font-bold uppercase text-slate-600">
            Net Due
          </p>
          <p
            className={`mt-0.5 text-base font-extrabold ${
              netDue > 0.005 ? "text-amber-800" : "text-emerald-800"
            }`}
          >
            {formatINR(netDue)}
          </p>
        </div>
      </section>

      {/* Record Payment / Add Credit Buttons */}
      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() =>
            setEntryFormType((t) =>
              t === "payment_received" ? null : "payment_received"
            )
          }
          className="inline-flex min-h-12 items-center justify-center gap-1.5 rounded-xl bg-emerald-700 px-3 text-sm font-bold text-white shadow-xs hover:bg-emerald-800"
        >
          <Plus className="h-4 w-4" />
          <span>Payment Received</span>
        </button>

        <button
          type="button"
          onClick={() =>
            setEntryFormType((t) =>
              t === "credit_given" ? null : "credit_given"
            )
          }
          className="inline-flex min-h-12 items-center justify-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3 text-sm font-bold text-amber-950 hover:bg-amber-100"
        >
          <Plus className="h-4 w-4" />
          <span>Add Credit</span>
        </button>
      </div>

      {entryFormType && (
        <form
          onSubmit={handleAddLedgerEntry}
          className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs"
        >
          <h2 className="text-sm font-bold text-slate-900">
            {entryFormType === "payment_received"
              ? "Record Payment Received"
              : "Add Manual Udhaar Credit"}
          </h2>
          <input
            type="number"
            inputMode="decimal"
            step="0.01"
            min="0.01"
            required
            value={entryAmount}
            onChange={(e) => setEntryAmount(e.target.value)}
            placeholder="Amount (₹)"
            className="min-h-12 w-full rounded-xl border border-slate-300 px-3.5 text-base text-slate-900"
          />
          <input
            type="text"
            value={entryNote}
            onChange={(e) => setEntryNote(e.target.value)}
            placeholder="Note (e.g. Cash, PhonePe, old khata)"
            className="min-h-11 w-full rounded-xl border border-slate-300 px-3.5 text-sm text-slate-900"
          />
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setEntryFormType(null)}
              className="min-h-11 flex-1 rounded-xl border border-slate-300 text-sm font-semibold text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingEntry}
              className="min-h-11 flex-1 rounded-xl bg-slate-900 text-sm font-semibold text-white disabled:opacity-60"
            >
              {savingEntry ? "Saving..." : "Save Entry"}
            </button>
          </div>
        </form>
      )}

      {/* WhatsApp Sharing Panel */}
      <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-bold text-slate-900">
            WhatsApp Actions
          </h2>
          <div className="grid grid-cols-2 rounded-lg bg-slate-100 p-0.5">
            <button
              type="button"
              onClick={() => setWaLang("en")}
              className={`min-h-9 rounded-md px-3 text-xs font-bold ${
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
              className={`min-h-9 rounded-md px-3 text-xs font-bold ${
                waLang === "hi"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600"
              }`}
            >
              हिंदी
            </button>
          </div>
        </div>

        {/* Pending Statement Button */}
        <button
          type="button"
          disabled={sendingKey === "statement" || netDue <= 0.005}
          onClick={handleSendPendingStatement}
          className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 text-sm font-bold text-white hover:bg-emerald-800 disabled:bg-slate-200 disabled:text-slate-500"
        >
          <MessageCircle className="h-4 w-4" />
          <span>
            {sendingKey === "statement"
              ? "Opening WhatsApp..."
              : `Send Pending Statement (${formatINR(netDue)})`}
          </span>
        </button>

        {/* Purchased Items by Date Range */}
        <div className="space-y-2.5 border-t border-slate-100 pt-3">
          <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">
            <Calendar className="h-3.5 w-3.5" />
            <span>Purchased Items Summary</span>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label
                htmlFor="from-date"
                className="mb-1 block text-xs text-slate-500"
              >
                From
              </label>
              <input
                id="from-date"
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className="min-h-11 w-full rounded-xl border border-slate-300 px-2.5 text-sm text-slate-900"
              />
            </div>
            <div>
              <label
                htmlFor="to-date"
                className="mb-1 block text-xs text-slate-500"
              >
                To
              </label>
              <input
                id="to-date"
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className="min-h-11 w-full rounded-xl border border-slate-300 px-2.5 text-sm text-slate-900"
              />
            </div>
          </div>

          <button
            type="button"
            disabled={
              sendingKey === "purchased" || purchasedSummary.items.length === 0
            }
            onClick={handleSendPurchasedItems}
            className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-emerald-700 bg-emerald-50 px-4 text-sm font-bold text-emerald-900 hover:bg-emerald-100 disabled:border-slate-200 disabled:bg-slate-100 disabled:text-slate-400"
          >
            <MessageCircle className="h-4 w-4" />
            <span>
              {purchasedSummary.items.length === 0
                ? "No purchases in range"
                : `Send ${purchasedSummary.items.length} Purchased Item${
                    purchasedSummary.items.length === 1 ? "" : "s"
                  } (${formatINR(purchasedSummary.grandTotal)})`}
            </span>
          </button>
        </div>
      </section>

      {/* Pending Bills */}
      <section className="space-y-3">
        <div className="flex items-center gap-2">
          <ReceiptText className="h-4 w-4 text-slate-600" />
          <h2 className="text-base font-bold text-slate-900">
            Pending Bills ({pendingBills.length})
          </h2>
        </div>

        {pendingBills.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-4 text-sm text-slate-500">
            No pending udhaar bills.
          </div>
        ) : (
          <ul className="space-y-2.5">
            {pendingBills.map((pb) => {
              const fullSale = saleById.get(pb.sale.id);
              return (
                <li
                  key={pb.sale.id}
                  className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-bold text-slate-900">
                        Bill #{pb.sale.id.slice(0, 8).toUpperCase()}
                      </p>
                      <p className="text-xs text-slate-500">
                        {new Date(pb.sale.created_at).toLocaleString("en-IN", {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                        })}
                        {" • "}Total {formatINR(pb.sale.total_amount)}
                      </p>
                    </div>
                    <div className="text-right">
                      <span
                        className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-bold ${
                          pb.status === "partial"
                            ? "bg-amber-100 text-amber-800"
                            : "bg-red-100 text-red-800"
                        }`}
                      >
                        Due {formatINR(pb.dueAmount)}
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      disabled={sendingKey === `bill-${pb.sale.id}`}
                      onClick={() => handleSendSingleBill(pb.sale)}
                      className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl bg-emerald-700 px-3 text-xs font-bold text-white hover:bg-emerald-800 disabled:opacity-60"
                    >
                      <MessageCircle className="h-4 w-4" />
                      <span>Send Bill</span>
                    </button>

                    {fullSale && (
                      <SharePdfButton
                        bill={toPublicBillData(fullSale)}
                        className="min-h-11 text-xs"
                      />
                    )}
                  </div>

                  <Link
                    href={`/b/${pb.sale.public_token}`}
                    target="_blank"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:underline"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    <span>Open public bill link</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Running Balance Ledger */}
      <section className="space-y-3">
        <h2 className="text-base font-bold text-slate-900">
          Ledger History ({entriesWithBalance.length})
        </h2>

        {entriesWithBalance.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-4 text-sm text-slate-500">
            No credit or payment entries yet.
          </div>
        ) : (
          <ul className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white">
            {entriesWithBalance.map((entry) => {
              const isCredit = entry.entry_type === "credit_given";
              return (
                <li
                  key={entry.id}
                  className="flex items-center justify-between gap-3 px-4 py-3 text-sm"
                >
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-slate-900">
                      {isCredit ? "Credit Given" : "Payment Received"}
                    </p>
                    <p className="truncate text-xs text-slate-500">
                      {entry.note ? `${entry.note} • ` : ""}
                      {new Date(entry.created_at).toLocaleString("en-IN", {
                        day: "numeric",
                        month: "short",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </p>
                  </div>
                  <div className="text-right">
                    <p
                      className={`font-bold ${
                        isCredit ? "text-amber-700" : "text-emerald-700"
                      }`}
                    >
                      {isCredit ? "+" : "-"}
                      {formatINR(entry.amount)}
                    </p>
                    <p className="text-xs text-slate-500">
                      Bal: {formatINR(entry.runningBalance)}
                    </p>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Message Log */}
      <section className="space-y-3">
        <div className="flex items-center gap-2">
          <History className="h-4 w-4 text-slate-600" />
          <h2 className="text-base font-bold text-slate-900">
            WhatsApp Message Log ({messages.length})
          </h2>
        </div>

        {messages.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-4 text-sm text-slate-500">
            No WhatsApp messages sent to this customer yet.
          </div>
        ) : (
          <ul className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white">
            {messages.map((msg) => (
              <li
                key={msg.id}
                className="flex items-center justify-between gap-3 px-4 py-3 text-sm"
              >
                <div>
                  <p className="font-semibold text-slate-900">
                    {getMessageTypeLabel(msg.message_type)}
                  </p>
                  <p className="text-xs text-slate-500">
                    {new Date(msg.created_at).toLocaleString("en-IN", {
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </p>
                </div>
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-bold uppercase text-slate-700">
                  {msg.language}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

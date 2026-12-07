"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  Search,
  UserPlus,
  BellRing,
  ChevronRight,
  MessageCircle,
  SkipForward,
  CheckCircle2,
  X,
  Phone,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { formatINR } from "@/lib/format";
import { formatPhoneDisplay, normalizeIndianPhone } from "@/lib/phone";
import { buildPendingStatementMessage } from "@/lib/whatsapp-templates";
import { sendWhatsApp } from "@/lib/whatsapp";
import { useLanguage } from "@/lib/i18n/LanguageProvider";
import type { PendingBillInfo } from "@/lib/udhaar";
import type { Customer, MessageLanguage } from "@/types/database";

export interface CustomerSummaryRow {
  customer: Customer;
  totalCredit: number;
  totalPaid: number;
  netDue: number;
  pendingBills: PendingBillInfo[];
}

interface UdhaarListClientProps {
  shopId: string;
  shopName: string;
  initialRows: CustomerSummaryRow[];
}

export function UdhaarListClient({
  shopId,
  shopName,
  initialRows,
}: UdhaarListClientProps) {
  const [rows, setRows] = useState<CustomerSummaryRow[]>(initialRows);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<"pending" | "all">("pending");

  // Add customer inline
  const [showAdd, setShowAdd] = useState(false);
  const [newName, setNewName] = useState("");
  const [newPhone, setNewPhone] = useState("");
  const [savingCustomer, setSavingCustomer] = useState(false);

  const { language: appLanguage } = useLanguage();
  // Remind all sequential flow
  const [remindMode, setRemindMode] = useState(false);
  const [remindIndex, setRemindIndex] = useState(0);
  const [remindLang, setRemindLang] = useState<MessageLanguage>(appLanguage);
  const [remindedIds, setRemindedIds] = useState<string[]>([]);
  const [inlinePhoneInput, setInlinePhoneInput] = useState("");
  const [savingInlinePhone, setSavingInlinePhone] = useState(false);
  const [sendingWa, setSendingWa] = useState(false);

  const [error, setError] = useState<string | null>(null);

  const pendingCustomers = useMemo(
    () =>
      rows
        .filter((r) => r.netDue > 0.005)
        .sort((a, b) => b.netDue - a.netDue),
    [rows]
  );

  const totalPendingDue = useMemo(
    () =>
      pendingCustomers.reduce(
        (sum, r) => Math.round((sum + r.netDue) * 100) / 100,
        0
      ),
    [pendingCustomers]
  );

  const visibleRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      if (filter === "pending" && r.netDue <= 0.005) return false;
      if (!q) return true;
      return (
        r.customer.name.toLowerCase().includes(q) ||
        (r.customer.phone ?? "").includes(q)
      );
    });
  }, [rows, search, filter]);

  async function handleAddCustomer(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) {
      setError("Customer name is required.");
      return;
    }

    const phoneRes = normalizeIndianPhone(newPhone);
    if (!phoneRes.ok) {
      setError(phoneRes.error);
      return;
    }

    setError(null);
    setSavingCustomer(true);
    try {
      const supabase = createClient();
      const { data, error: insertErr } = await supabase
        .from("customers")
        .insert({
          shop_id: shopId,
          name: trimmed,
          phone: phoneRes.value,
        })
        .select("*")
        .single();

      if (insertErr) {
        setError(insertErr.message);
        setSavingCustomer(false);
        return;
      }

      const created = data as Customer;
      setRows((prev) =>
        [
          {
            customer: created,
            totalCredit: 0,
            totalPaid: 0,
            netDue: 0,
            pendingBills: [],
          },
          ...prev,
        ].sort((a, b) => a.customer.name.localeCompare(b.customer.name))
      );
      setNewName("");
      setNewPhone("");
      setShowAdd(false);
      setFilter("all");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add customer.");
    } finally {
      setSavingCustomer(false);
    }
  }

  function startRemindAll() {
    setError(null);
    setRemindIndex(0);
    setRemindedIds([]);
    setInlinePhoneInput("");
    setRemindMode(true);
  }

  const currentRemindRow = pendingCustomers[remindIndex] ?? null;

  const currentReminderPreview = useMemo(() => {
    if (!currentRemindRow) return "";
    const origin =
      typeof window !== "undefined" ? window.location.origin : "";
    return buildPendingStatementMessage({
      language: remindLang,
      shopName,
      customerName: currentRemindRow.customer.name,
      totalDue: currentRemindRow.netDue,
      pendingBills: currentRemindRow.pendingBills.map((pb) => ({
        createdAt: pb.sale.created_at,
        totalAmount: Number(pb.sale.total_amount),
        dueAmount: pb.dueAmount,
        billUrl: origin ? `${origin}/b/${pb.sale.public_token}` : undefined,
      })),
    });
  }, [currentRemindRow, remindLang, shopName]);

  async function handleSaveInlinePhone(customerId: string) {
    const phoneRes = normalizeIndianPhone(inlinePhoneInput);
    if (!phoneRes.ok || !phoneRes.value) {
      setError(
        phoneRes.ok
          ? "Enter a 10-digit Indian mobile number."
          : phoneRes.error
      );
      return;
    }

    setError(null);
    setSavingInlinePhone(true);
    try {
      const supabase = createClient();
      const { data, error: updErr } = await supabase
        .from("customers")
        .update({ phone: phoneRes.value })
        .eq("id", customerId)
        .eq("shop_id", shopId)
        .select("*")
        .single();

      if (updErr) {
        setError(updErr.message);
        setSavingInlinePhone(false);
        return;
      }

      const updated = data as Customer;
      setRows((prev) =>
        prev.map((r) =>
          r.customer.id === customerId ? { ...r, customer: updated } : r
        )
      );
      setInlinePhoneInput("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save phone.");
    } finally {
      setSavingInlinePhone(false);
    }
  }

  async function handleSendCurrentReminder() {
    if (!currentRemindRow) return;
    setError(null);
    setSendingWa(true);

    try {
      await sendWhatsApp({
        shopId,
        customerId: currentRemindRow.customer.id,
        phone: currentRemindRow.customer.phone,
        messageType: "pending_statement",
        language: remindLang,
        text: currentReminderPreview,
      });

      setRemindedIds((prev) =>
        prev.includes(currentRemindRow.customer.id)
          ? prev
          : [...prev, currentRemindRow.customer.id]
      );

      if (remindIndex < pendingCustomers.length - 1) {
        setRemindIndex((i) => i + 1);
        setInlinePhoneInput("");
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not open WhatsApp."
      );
    } finally {
      setSendingWa(false);
    }
  }

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Udhaar Khata</h1>
          <p className="text-xs text-slate-500">
            Track credit, payments &amp; WhatsApp reminders
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowAdd((v) => !v)}
          className="inline-flex min-h-12 items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-semibold text-slate-800 hover:bg-slate-50"
        >
          <UserPlus className="h-4 w-4" />
          <span>Add</span>
        </button>
      </div>

      {/* Total Pending Summary + Remind All */}
      <section className="rounded-2xl border border-amber-200 bg-amber-50 p-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-amber-800">
              Total Pending Udhaar
            </p>
            <p className="mt-0.5 text-2xl font-extrabold text-amber-950">
              {formatINR(totalPendingDue)}
            </p>
            <p className="text-xs text-amber-900">
              {pendingCustomers.length} customer
              {pendingCustomers.length === 1 ? "" : "s"} with balance due
            </p>
          </div>

          {pendingCustomers.length > 0 && (
            <button
              type="button"
              onClick={startRemindAll}
              className="inline-flex min-h-12 shrink-0 items-center gap-2 rounded-xl bg-amber-600 px-4 text-sm font-bold text-white shadow-xs transition hover:bg-amber-700 active:bg-amber-800"
            >
              <BellRing className="h-4 w-4" />
              <span>Remind all</span>
            </button>
          )}
        </div>
      </section>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm font-medium text-red-800"
        >
          {error}
        </div>
      )}

      {/* Add Customer Inline */}
      {showAdd && (
        <form
          onSubmit={handleAddCustomer}
          className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900">New Customer</h2>
            <button
              type="button"
              onClick={() => setShowAdd(false)}
              className="text-xs font-semibold text-slate-500"
            >
              Close
            </button>
          </div>
          <input
            type="text"
            required
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Customer name"
            className="min-h-12 w-full rounded-xl border border-slate-300 px-3.5 text-base text-slate-900"
          />
          <input
            type="tel"
            inputMode="tel"
            value={newPhone}
            onChange={(e) => setNewPhone(e.target.value)}
            placeholder="10-digit WhatsApp number (e.g. 9876543210)"
            className="min-h-12 w-full rounded-xl border border-slate-300 px-3.5 text-base text-slate-900"
          />
          <button
            type="submit"
            disabled={savingCustomer}
            className="min-h-12 w-full rounded-xl bg-emerald-700 px-4 text-base font-semibold text-white disabled:opacity-60"
          >
            {savingCustomer ? "Saving..." : "Save Customer"}
          </button>
        </form>
      )}

      {/* Sequential "Remind all" panel (one customer at a time) */}
      {remindMode && currentRemindRow && (
        <section className="space-y-3 rounded-2xl border-2 border-emerald-700 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-emerald-700">
                Remind All • {remindIndex + 1} of {pendingCustomers.length}
              </p>
              <h2 className="text-base font-bold text-slate-900">
                {currentRemindRow.customer.name}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setRemindMode(false)}
              aria-label="Close remind all"
              className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-xs text-slate-500">Pending Balance</p>
              <p className="text-lg font-extrabold text-amber-700">
                {formatINR(currentRemindRow.netDue)}
              </p>
            </div>

            <div className="grid grid-cols-2 rounded-lg bg-slate-100 p-0.5">
              <button
                type="button"
                onClick={() => setRemindLang("en")}
                className={`min-h-9 rounded-md px-3 text-xs font-bold ${
                  remindLang === "en"
                    ? "bg-white text-slate-900 shadow-xs"
                    : "text-slate-600"
                }`}
              >
                English
              </button>
              <button
                type="button"
                onClick={() => setRemindLang("hi")}
                className={`min-h-9 rounded-md px-3 text-xs font-bold ${
                  remindLang === "hi"
                    ? "bg-white text-slate-900 shadow-xs"
                    : "text-slate-600"
                }`}
              >
                हिंदी
              </button>
            </div>
          </div>

          {!currentRemindRow.customer.phone ? (
            <div className="space-y-2 rounded-xl border border-amber-200 bg-amber-50 p-3">
              <p className="text-xs font-semibold text-amber-900">
                No WhatsApp number saved for this customer. Add one to send:
              </p>
              <div className="flex gap-2">
                <input
                  type="tel"
                  inputMode="tel"
                  value={inlinePhoneInput}
                  onChange={(e) => setInlinePhoneInput(e.target.value)}
                  placeholder="9876543210"
                  className="min-h-11 flex-1 rounded-lg border border-slate-300 bg-white px-3 text-base text-slate-900"
                />
                <button
                  type="button"
                  disabled={savingInlinePhone}
                  onClick={() =>
                    handleSaveInlinePhone(currentRemindRow.customer.id)
                  }
                  className="min-h-11 rounded-lg bg-slate-900 px-3.5 text-sm font-semibold text-white"
                >
                  {savingInlinePhone ? "..." : "Save"}
                </button>
              </div>
            </div>
          ) : (
            <p className="flex items-center gap-1.5 text-xs font-medium text-slate-600">
              <Phone className="h-3.5 w-3.5" />
              <span>{formatPhoneDisplay(currentRemindRow.customer.phone)}</span>
              {remindedIds.includes(currentRemindRow.customer.id) && (
                <span className="ml-2 inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-bold text-emerald-800">
                  <CheckCircle2 className="h-3 w-3" /> Sent
                </span>
              )}
            </p>
          )}

          <pre className="max-h-40 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50 p-3 font-sans text-xs whitespace-pre-wrap text-slate-700">
            {currentReminderPreview}
          </pre>

          <div className="flex gap-2">
            <button
              type="button"
              disabled={sendingWa || !currentRemindRow.customer.phone}
              onClick={handleSendCurrentReminder}
              className="inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 text-sm font-bold text-white hover:bg-emerald-800 disabled:opacity-50"
            >
              <MessageCircle className="h-4 w-4" />
              <span>
                {sendingWa
                  ? "Opening..."
                  : remindIndex < pendingCustomers.length - 1
                    ? "Send & Next"
                    : "Send Reminder"}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                if (remindIndex < pendingCustomers.length - 1) {
                  setRemindIndex((i) => i + 1);
                  setInlinePhoneInput("");
                } else {
                  setRemindMode(false);
                }
              }}
              className="inline-flex min-h-12 items-center justify-center gap-1 rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              <span>
                {remindIndex < pendingCustomers.length - 1 ? "Next" : "Done"}
              </span>
              <SkipForward className="h-4 w-4" />
            </button>
          </div>
        </section>
      )}

      {/* Search & Filter */}
      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-3.5 h-5 w-5 -translate-y-1/2 text-slate-400" />
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search customer name or phone..."
          className="min-h-12 w-full rounded-xl border border-slate-300 bg-white pr-4 pl-11 text-base text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 focus:outline-none"
        />
      </div>

      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => setFilter("pending")}
          className={`min-h-11 rounded-full px-4 text-sm font-semibold transition ${
            filter === "pending"
              ? "bg-slate-900 text-white"
              : "border border-slate-200 bg-white text-slate-700"
          }`}
        >
          Pending ({pendingCustomers.length})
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
          All Customers ({rows.length})
        </button>
      </div>

      {/* Customer Cards */}
      {visibleRows.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-600">
          {filter === "pending" && rows.length > 0
            ? "All customer udhaar accounts are settled!"
            : "No customers found."}
        </div>
      ) : (
        <ul className="space-y-2.5">
          {visibleRows.map(({ customer, netDue, pendingBills }) => (
            <li key={customer.id}>
              <Link
                href={`/app/udhaar/${customer.id}`}
                className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs transition hover:bg-slate-50 active:bg-slate-100"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-base font-bold text-slate-900">
                    {customer.name}
                  </p>
                  <p className="text-xs text-slate-500">
                    {customer.phone
                      ? formatPhoneDisplay(customer.phone)
                      : "No phone added"}
                    {pendingBills.length > 0 &&
                      ` • ${pendingBills.length} unpaid bill${
                        pendingBills.length === 1 ? "" : "s"
                      }`}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <div className="text-right">
                    <p
                      className={`text-base font-extrabold ${
                        netDue > 0.005
                          ? "text-amber-700"
                          : "text-emerald-700"
                      }`}
                    >
                      {netDue > 0.005 ? formatINR(netDue) : "Settled"}
                    </p>
                    {netDue > 0.005 && (
                      <p className="text-[11px] font-medium text-slate-500">
                        Due
                      </p>
                    )}
                  </div>
                  <ChevronRight className="h-5 w-5 text-slate-400" />
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

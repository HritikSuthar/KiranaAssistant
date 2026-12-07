import type { LedgerEntry, Sale } from "@/types/database";

export interface LedgerEntryWithBalance extends LedgerEntry {
  runningBalance: number;
}

export interface PendingBillInfo {
  sale: Sale;
  paidAmount: number;
  dueAmount: number;
  status: "unpaid" | "partial" | "paid";
}

/**
 * Computes totals and running balance per entry (returned newest-first for UI).
 */
export function computeCustomerBalance(entries: LedgerEntry[]): {
  totalCredit: number;
  totalPaid: number;
  netDue: number;
  entriesWithBalance: LedgerEntryWithBalance[];
} {
  const chronological = [...entries].sort(
    (a, b) =>
      new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
  );

  let running = 0;
  let totalCredit = 0;
  let totalPaid = 0;

  const withBalance: LedgerEntryWithBalance[] = chronological.map((entry) => {
    const amt = Number(entry.amount) || 0;
    if (entry.entry_type === "credit_given") {
      totalCredit += amt;
      running += amt;
    } else {
      totalPaid += amt;
      running -= amt;
    }
    running = Math.round(running * 100) / 100;
    return {
      ...entry,
      runningBalance: running,
    };
  });

  return {
    totalCredit: Math.round(totalCredit * 100) / 100,
    totalPaid: Math.round(totalPaid * 100) / 100,
    netDue: Math.round(running * 100) / 100,
    entriesWithBalance: withBalance.reverse(),
  };
}

/**
 * Allocates total payments received chronologically (FIFO) across udhaar bills
 * to determine which bills are unpaid or partially paid.
 */
export function computePendingBills(
  udhaarSales: Sale[],
  totalPaid: number
): PendingBillInfo[] {
  const chronological = [...udhaarSales]
    .filter((s) => s.payment_type === "udhaar")
    .sort(
      (a, b) =>
        new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
    );

  let remainingPayment = Math.max(0, Number(totalPaid) || 0);

  const evaluated: PendingBillInfo[] = chronological.map((sale) => {
    const billTotal = Number(sale.total_amount) || 0;
    const paidForBill = Math.min(billTotal, remainingPayment);
    remainingPayment = Math.max(
      0,
      Math.round((remainingPayment - paidForBill) * 100) / 100
    );
    const dueAmount = Math.max(
      0,
      Math.round((billTotal - paidForBill) * 100) / 100
    );

    const status: PendingBillInfo["status"] =
      dueAmount <= 0.005
        ? "paid"
        : paidForBill > 0.005
          ? "partial"
          : "unpaid";

    return {
      sale,
      paidAmount: Math.round(paidForBill * 100) / 100,
      dueAmount,
      status,
    };
  });

  return evaluated.filter((b) => b.dueAmount > 0.005).reverse();
}

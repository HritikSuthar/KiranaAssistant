import { formatINR, formatQty } from "@/lib/format";
import type { MessageLanguage, PaymentType } from "@/types/database";

export interface BillMessageParams {
  language: MessageLanguage;
  shopName: string;
  customerName?: string | null;
  totalAmount: number;
  paymentType: PaymentType;
  billDate: string;
  billUrl: string;
}

export interface PendingBillSummary {
  createdAt: string;
  totalAmount: number;
  dueAmount: number;
  billUrl?: string;
}

export interface PendingStatementParams {
  language: MessageLanguage;
  shopName: string;
  customerName: string;
  totalDue: number;
  pendingBills: PendingBillSummary[];
}

export interface PurchasedItemSummary {
  productName: string;
  unit: string;
  quantity: number;
  lineTotal: number;
}

export interface PurchasedItemsParams {
  language: MessageLanguage;
  shopName: string;
  customerName: string;
  fromDate: string;
  toDate: string;
  items: PurchasedItemSummary[];
  grandTotal: number;
}

function formatShortDate(iso: string, lang: MessageLanguage): string {
  return new Date(iso).toLocaleDateString(lang === "hi" ? "hi-IN" : "en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function buildBillMessage(params: BillMessageParams): string {
  const {
    language,
    shopName,
    customerName,
    totalAmount,
    paymentType,
    billDate,
    billUrl,
  } = params;

  const formattedTotal = formatINR(totalAmount);
  const dateText = formatShortDate(billDate, language);

  if (language === "hi") {
    const greeting = customerName ? `नमस्ते ${customerName} जी,` : "नमस्ते,";
    const payLabel = paymentType === "udhaar" ? "उधार" : "नकद / UPI";
    return [
      greeting,
      `*${shopName}* से आपका बिल:`,
      `तारीख: ${dateText}`,
      `कुल राशि: *${formattedTotal}* (${payLabel})`,
      "",
      `पूरा बिल यहाँ देखें:`,
      billUrl,
      "",
      "धन्यवाद!",
    ].join("\n");
  }

  const greeting = customerName ? `Namaste ${customerName},` : "Namaste,";
  const payLabel = paymentType === "udhaar" ? "Udhaar" : "Cash / UPI";
  return [
    greeting,
    `Here is your bill from *${shopName}*:`,
    `Date: ${dateText}`,
    `Total: *${formattedTotal}* (${payLabel})`,
    "",
    `View itemised bill:`,
    billUrl,
    "",
    "Thank you!",
  ].join("\n");
}

export function buildPendingStatementMessage(
  params: PendingStatementParams
): string {
  const { language, shopName, customerName, totalDue, pendingBills } = params;
  const formattedDue = formatINR(totalDue);

  if (language === "hi") {
    const lines = [
      `नमस्ते ${customerName} जी,`,
      `*${shopName}* में आपका बकाया हिसाब:`,
    ];

    if (pendingBills.length > 0) {
      lines.push("");
      pendingBills.forEach((bill, idx) => {
        const d = formatShortDate(bill.createdAt, "hi");
        const billLine = `${idx + 1}. ${d} — बकाया ${formatINR(bill.dueAmount)}`;
        lines.push(bill.billUrl ? `${billLine} (${bill.billUrl})` : billLine);
      });
    }

    lines.push("");
    lines.push(`कुल बकाया राशि: *${formattedDue}*`);
    lines.push("कृपया सुविधा अनुसार भुगतान करें। धन्यवाद!");
    return lines.join("\n");
  }

  const lines = [
    `Namaste ${customerName},`,
    `Udhaar payment reminder from *${shopName}*:`,
  ];

  if (pendingBills.length > 0) {
    lines.push("");
    pendingBills.forEach((bill, idx) => {
      const d = formatShortDate(bill.createdAt, "en");
      const billLine = `${idx + 1}. ${d} — Due ${formatINR(bill.dueAmount)}`;
      lines.push(bill.billUrl ? `${billLine} (${bill.billUrl})` : billLine);
    });
  }

  lines.push("");
  lines.push(`Total Pending Balance: *${formattedDue}*`);
  lines.push("Please clear when convenient. Thank you!");
  return lines.join("\n");
}

export function buildPurchasedItemsMessage(
  params: PurchasedItemsParams
): string {
  const {
    language,
    shopName,
    customerName,
    fromDate,
    toDate,
    items,
    grandTotal,
  } = params;

  const fromLabel = formatShortDate(fromDate, language);
  const toLabel = formatShortDate(toDate, language);

  if (language === "hi") {
    const lines = [
      `नमस्ते ${customerName} जी,`,
      `*${shopName}* से ${fromLabel} से ${toLabel} तक की खरीदारी का विवरण:`,
      "",
    ];

    items.forEach((item, idx) => {
      lines.push(
        `${idx + 1}. ${item.productName} — ${formatQty(item.quantity)} ${item.unit} = ${formatINR(item.lineTotal)}`
      );
    });

    lines.push("");
    lines.push(`कुल खरीद: *${formatINR(grandTotal)}*`);
    lines.push("धन्यवाद!");
    return lines.join("\n");
  }

  const lines = [
    `Namaste ${customerName},`,
    `Your purchase summary at *${shopName}* (${fromLabel} to ${toLabel}):`,
    "",
  ];

  items.forEach((item, idx) => {
    lines.push(
      `${idx + 1}. ${item.productName} — ${formatQty(item.quantity)} ${item.unit} = ${formatINR(item.lineTotal)}`
    );
  });

  lines.push("");
  lines.push(`Total Purchases: *${formatINR(grandTotal)}*`);
  lines.push("Thank you!");
  return lines.join("\n");
}

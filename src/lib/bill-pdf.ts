import { jsPDF } from "jspdf";
import { formatQty } from "@/lib/format";
import type { PublicBillData } from "@/types/database";

function formatPdfCurrency(amount: number): string {
  // Use ASCII "Rs." in standard PDF Helvetica font so glyphs never garble
  const num = Number(amount) || 0;
  return `Rs. ${num.toLocaleString("en-IN", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })}`;
}

export function generateBillPdfBlob(bill: PublicBillData): {
  blob: Blob;
  filename: string;
} {
  const lineHeight = 7;
  const estimatedHeight = Math.max(150, 82 + bill.items.length * lineHeight);
  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: [105, estimatedHeight],
  });

  const pageWidth = 105;
  const margin = 8;
  let y = 12;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  doc.text(bill.shop_name, pageWidth / 2, y, { align: "center" });
  y += 5;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  const subLine = [bill.shop_city, bill.shop_phone].filter(Boolean).join(" | ");
  if (subLine) {
    doc.text(subLine, pageWidth / 2, y, { align: "center" });
    y += 5;
  }

  doc.setDrawColor(180);
  doc.line(margin, y, pageWidth - margin, y);
  y += 6;

  const billDate = new Date(bill.created_at).toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

  doc.setFontSize(8.5);
  doc.text(`Date: ${billDate}`, margin, y);
  doc.text(
    `Pay: ${bill.payment_type === "udhaar" ? "UDHAAR" : "CASH / UPI"}`,
    pageWidth - margin,
    y,
    { align: "right" }
  );
  y += 4;
  doc.text(`Bill #${bill.bill_id.slice(0, 8).toUpperCase()}`, margin, y);
  y += 4;

  doc.line(margin, y, pageWidth - margin, y);
  y += 5;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.text("Item", margin, y);
  doc.text("Qty", 58, y, { align: "right" });
  doc.text("Rate", 75, y, { align: "right" });
  doc.text("Amt", pageWidth - margin, y, { align: "right" });
  y += 3;

  doc.line(margin, y, pageWidth - margin, y);
  y += 5;

  doc.setFont("helvetica", "normal");
  for (const item of bill.items) {
    const truncatedName =
      item.product_name.length > 22
        ? `${item.product_name.slice(0, 21)}...`
        : item.product_name;

    doc.text(truncatedName, margin, y);
    doc.text(`${formatQty(item.quantity)} ${item.unit}`, 58, y, {
      align: "right",
    });
    doc.text(`${Number(item.unit_price).toFixed(0)}`, 75, y, {
      align: "right",
    });
    doc.text(formatPdfCurrency(item.line_total), pageWidth - margin, y, {
      align: "right",
    });
    y += lineHeight;
  }

  doc.line(margin, y, pageWidth - margin, y);
  y += 6;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.text("TOTAL", margin, y);
  doc.text(formatPdfCurrency(bill.total_amount), pageWidth - margin, y, {
    align: "right",
  });
  y += 10;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.text("Thank you for shopping with us!", pageWidth / 2, y, {
    align: "center",
  });

  const blob = doc.output("blob");
  const filename = `bill-${bill.bill_id.slice(0, 8)}.pdf`;
  return { blob, filename };
}

/**
 * Shares the generated bill PDF via Web Share API when supported,
 * falling back to downloading the PDF file directly.
 */
export async function shareOrDownloadBillPdf(
  bill: PublicBillData
): Promise<"shared" | "downloaded" | "cancelled"> {
  const { blob, filename } = generateBillPdfBlob(bill);
  const file = new File([blob], filename, { type: "application/pdf" });

  if (
    typeof navigator !== "undefined" &&
    typeof navigator.share === "function" &&
    typeof navigator.canShare === "function" &&
    navigator.canShare({ files: [file] })
  ) {
    try {
      await navigator.share({
        title: `${bill.shop_name} Bill`,
        text: `Bill from ${bill.shop_name}`,
        files: [file],
      });
      return "shared";
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        return "cancelled";
      }
      // Fall through to download fallback
    }
  }

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return "downloaded";
}

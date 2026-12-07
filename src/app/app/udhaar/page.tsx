import { getAuthenticatedUserAndShop } from "@/lib/shop";
import { createClient } from "@/lib/supabase/server";
import { computeCustomerBalance, computePendingBills } from "@/lib/udhaar";
import {
  UdhaarListClient,
  type CustomerSummaryRow,
} from "@/components/udhaar/UdhaarListClient";
import type { Customer, LedgerEntry, Sale } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function UdhaarPage() {
  const { shop } = await getAuthenticatedUserAndShop();
  const supabase = await createClient();

  const [{ data: customersData }, { data: ledgerData }, { data: salesData }] =
    await Promise.all([
      supabase
        .from("customers")
        .select("*")
        .eq("shop_id", shop!.id)
        .order("name", { ascending: true }),
      supabase
        .from("ledger_entries")
        .select("*")
        .eq("shop_id", shop!.id),
      supabase
        .from("sales")
        .select("*")
        .eq("shop_id", shop!.id)
        .eq("payment_type", "udhaar"),
    ]);

  const customers = (customersData ?? []) as Customer[];
  const ledger = (ledgerData ?? []) as LedgerEntry[];
  const udhaarSales = (salesData ?? []) as Sale[];

  const ledgerByCustomer = new Map<string, LedgerEntry[]>();
  for (const entry of ledger) {
    const list = ledgerByCustomer.get(entry.customer_id) ?? [];
    list.push(entry);
    ledgerByCustomer.set(entry.customer_id, list);
  }

  const salesByCustomer = new Map<string, Sale[]>();
  for (const sale of udhaarSales) {
    if (!sale.customer_id) continue;
    const list = salesByCustomer.get(sale.customer_id) ?? [];
    list.push(sale);
    salesByCustomer.set(sale.customer_id, list);
  }

  const rows: CustomerSummaryRow[] = customers.map((customer) => {
    const custLedger = ledgerByCustomer.get(customer.id) ?? [];
    const custSales = salesByCustomer.get(customer.id) ?? [];
    const { totalCredit, totalPaid, netDue } =
      computeCustomerBalance(custLedger);
    const pendingBills = computePendingBills(custSales, totalPaid);

    return {
      customer,
      totalCredit,
      totalPaid,
      netDue,
      pendingBills,
    };
  });

  return (
    <UdhaarListClient
      shopId={shop!.id}
      shopName={shop!.name}
      initialRows={rows}
    />
  );
}

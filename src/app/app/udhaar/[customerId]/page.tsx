import { notFound } from "next/navigation";
import { getAuthenticatedUserAndShop } from "@/lib/shop";
import { createClient } from "@/lib/supabase/server";
import {
  CustomerLedgerClient,
  type SaleWithItems,
} from "@/components/udhaar/CustomerLedgerClient";
import type {
  Customer,
  LedgerEntry,
  MessageLog,
  Sale,
  SaleItem,
} from "@/types/database";

export const dynamic = "force-dynamic";

interface CustomerPageProps {
  params: Promise<{ customerId: string }>;
}

export default async function CustomerUdhaarPage({
  params,
}: CustomerPageProps) {
  const { customerId } = await params;
  const { shop } = await getAuthenticatedUserAndShop();
  const supabase = await createClient();

  const { data: customerData } = await supabase
    .from("customers")
    .select("*")
    .eq("id", customerId)
    .eq("shop_id", shop!.id)
    .maybeSingle();

  if (!customerData) {
    notFound();
  }

  const [{ data: entriesData }, { data: salesData }, { data: messagesData }] =
    await Promise.all([
      supabase
        .from("ledger_entries")
        .select("*")
        .eq("shop_id", shop!.id)
        .eq("customer_id", customerId)
        .order("created_at", { ascending: true }),
      supabase
        .from("sales")
        .select("*")
        .eq("shop_id", shop!.id)
        .eq("customer_id", customerId)
        .order("created_at", { ascending: false }),
      supabase
        .from("message_log")
        .select("*")
        .eq("shop_id", shop!.id)
        .eq("customer_id", customerId)
        .order("created_at", { ascending: false }),
    ]);

  const sales = (salesData ?? []) as Sale[];
  const saleIds = sales.map((s) => s.id);

  let saleItems: SaleItem[] = [];
  if (saleIds.length > 0) {
    const { data: itemsData } = await supabase
      .from("sale_items")
      .select("*")
      .eq("shop_id", shop!.id)
      .in("sale_id", saleIds)
      .order("created_at", { ascending: true });
    saleItems = (itemsData ?? []) as SaleItem[];
  }

  const itemsBySale = new Map<string, SaleItem[]>();
  for (const item of saleItems) {
    const list = itemsBySale.get(item.sale_id) ?? [];
    list.push(item);
    itemsBySale.set(item.sale_id, list);
  }

  const salesWithItems: SaleWithItems[] = sales.map((sale) => ({
    ...sale,
    items: itemsBySale.get(sale.id) ?? [],
  }));

  const now = new Date();
  const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
  const toIsoDate = (d: Date) => d.toISOString().slice(0, 10);

  return (
    <CustomerLedgerClient
      shopId={shop!.id}
      shopName={shop!.name}
      shopCity={shop!.city}
      shopPhone={shop!.phone}
      initialCustomer={customerData as Customer}
      initialEntries={(entriesData ?? []) as LedgerEntry[]}
      initialSales={salesWithItems}
      initialMessages={(messagesData ?? []) as MessageLog[]}
      defaultFromDate={toIsoDate(thirtyDaysAgo)}
      defaultToDate={toIsoDate(now)}
    />
  );
}

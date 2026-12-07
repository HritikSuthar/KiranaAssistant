import { getAuthenticatedUserAndShop } from "@/lib/shop";
import { createClient } from "@/lib/supabase/server";
import { FastBilling } from "@/components/billing/FastBilling";
import type { Customer, Product } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function BillPage() {
  const { shop } = await getAuthenticatedUserAndShop();
  const supabase = await createClient();

  const [{ data: productsData }, { data: customersData }] = await Promise.all([
    supabase
      .from("products")
      .select("*")
      .eq("shop_id", shop!.id)
      .eq("is_active", true)
      .order("name", { ascending: true }),
    supabase
      .from("customers")
      .select("*")
      .eq("shop_id", shop!.id)
      .order("name", { ascending: true }),
  ]);

  return (
    <FastBilling
      shopId={shop!.id}
      shopName={shop!.name}
      shopCity={shop!.city}
      shopPhone={shop!.phone}
      initialProducts={(productsData ?? []) as Product[]}
      initialCustomers={(customersData ?? []) as Customer[]}
    />
  );
}

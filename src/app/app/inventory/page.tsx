import { getAuthenticatedUserAndShop } from "@/lib/shop";
import { createClient } from "@/lib/supabase/server";
import { InventoryManager } from "@/components/inventory/InventoryManager";
import type { Product } from "@/types/database";

export const dynamic = "force-dynamic";

interface InventoryPageProps {
  searchParams: Promise<{ filter?: string }>;
}

export default async function InventoryPage({
  searchParams,
}: InventoryPageProps) {
  const { shop } = await getAuthenticatedUserAndShop();
  const params = await searchParams;
  const supabase = await createClient();

  const { data } = await supabase
    .from("products")
    .select("*")
    .eq("shop_id", shop!.id)
    .order("name", { ascending: true });

  const initialFilter =
    params.filter === "low" || params.filter === "inactive"
      ? params.filter
      : "all";

  return (
    <InventoryManager
      shopId={shop!.id}
      initialProducts={(data ?? []) as Product[]}
      initialFilter={initialFilter}
    />
  );
}

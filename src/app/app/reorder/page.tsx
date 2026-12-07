import { getAuthenticatedUserAndShop } from "@/lib/shop";
import { createClient } from "@/lib/supabase/server";
import { getISTLookbackStartISO } from "@/lib/date";
import { ReorderSuggestionsClient } from "@/components/reorder/ReorderSuggestionsClient";
import type { Product, SaleItem } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function ReorderPage() {
  const { shop } = await getAuthenticatedUserAndShop();
  const supabase = await createClient();
  const thirtyDaysStartIso = getISTLookbackStartISO(30);

  const [{ data: productsData }, { data: saleItemsData }] = await Promise.all([
    supabase
      .from("products")
      .select("*")
      .eq("shop_id", shop!.id)
      .eq("is_active", true)
      .order("name", { ascending: true }),
    supabase
      .from("sale_items")
      .select("product_id, quantity, created_at")
      .eq("shop_id", shop!.id)
      .gte("created_at", thirtyDaysStartIso),
  ]);

  return (
    <ReorderSuggestionsClient
      shopName={shop!.name}
      products={(productsData ?? []) as Product[]}
      saleItems={
        (saleItemsData ?? []) as Pick<
          SaleItem,
          "product_id" | "quantity" | "created_at"
        >[]
      }
    />
  );
}

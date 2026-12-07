import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Shop } from "@/types/database";

export async function getAuthenticatedUserAndShop(): Promise<{
  userId: string;
  email: string | null;
  shop: Shop | null;
}> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: shop } = await supabase
    .from("shops")
    .select("*")
    .eq("owner_id", user.id)
    .maybeSingle();

  return {
    userId: user.id,
    email: user.email ?? null,
    shop: (shop as Shop | null) ?? null,
  };
}

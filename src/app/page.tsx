import { createClient } from "@/lib/supabase/server";
import { getOptionalSupabaseEnv } from "@/lib/supabase/env";
import { LandingContent } from "@/components/landing/LandingContent";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const envConfigured = Boolean(getOptionalSupabaseEnv());

  let isSignedIn = false;
  let primaryHref = "/login";

  if (envConfigured) {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (user) {
      isSignedIn = true;
      const { data: shop } = await supabase
        .from("shops")
        .select("id")
        .eq("owner_id", user.id)
        .maybeSingle();

      primaryHref = shop ? "/app" : "/onboarding";
    }
  }

  return (
    <LandingContent
      primaryHref={primaryHref}
      isSignedIn={isSignedIn}
      envConfigured={envConfigured}
    />
  );
}

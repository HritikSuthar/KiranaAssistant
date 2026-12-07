import { redirect } from "next/navigation";
import { Store } from "lucide-react";
import { getAuthenticatedUserAndShop } from "@/lib/shop";
import { SignOutButton } from "@/components/layout/SignOutButton";
import { LanguageToggle } from "@/components/layout/LanguageToggle";
import { BottomNav } from "@/components/layout/BottomNav";

export const dynamic = "force-dynamic";

export default async function AppShellLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const { shop } = await getAuthenticatedUserAndShop();

  if (!shop) {
    redirect("/onboarding");
  }

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-lg flex-col bg-slate-50">
      <header className="sticky top-0 z-20 flex items-center justify-between gap-2 border-b border-slate-200 bg-white px-4 py-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-700 text-white">
            <Store className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-base font-bold text-slate-900">
              {shop.name}
            </p>
            <p className="truncate text-xs text-slate-500">
              {[shop.owner_name, shop.city].filter(Boolean).join(" • ") ||
                "Kirana Saathi"}
            </p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <LanguageToggle compact />
          <SignOutButton />
        </div>
      </header>

      <main className="flex-1 px-4 py-5 pb-24">{children}</main>

      <BottomNav />
    </div>
  );
}

import { redirect } from "next/navigation";
import { Store } from "lucide-react";
import { getAuthenticatedUserAndShop } from "@/lib/shop";
import { CreateShopForm } from "@/components/onboarding/CreateShopForm";
import { SignOutButton } from "@/components/layout/SignOutButton";

export const dynamic = "force-dynamic";

export default async function OnboardingPage() {
  const { userId, email, shop } = await getAuthenticatedUserAndShop();

  if (shop) {
    redirect("/app");
  }

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center px-4 py-8">
      <div className="mb-6 flex items-start justify-between gap-3">
        <div>
          <div className="mb-3 inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-700 text-white">
            <Store className="h-6 w-6" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Set up your Kirana Shop
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Signed in as <span className="font-medium text-slate-800">{email}</span>
          </p>
        </div>
        <SignOutButton />
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <CreateShopForm userId={userId} />
      </div>
    </main>
  );
}

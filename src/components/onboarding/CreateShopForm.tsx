"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

interface CreateShopFormProps {
  userId: string;
}

export function CreateShopForm({ userId }: CreateShopFormProps) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [ownerName, setOwnerName] = useState("");
  const [phone, setPhone] = useState("");
  const [city, setCity] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) {
      setError("Please enter your shop name.");
      return;
    }

    setError(null);
    setLoading(true);

    try {
      const supabase = createClient();
      const { error: insertError } = await supabase.from("shops").insert({
        owner_id: userId,
        name: trimmedName,
        owner_name: ownerName.trim() || null,
        phone: phone.trim() || null,
        city: city.trim() || null,
      });

      if (insertError) {
        setError(insertError.message);
        setLoading(false);
        return;
      }

      router.push("/app");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create shop.");
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {error && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-3.5 text-sm font-medium text-red-800"
        >
          {error}
        </div>
      )}

      <div>
        <label
          htmlFor="shop-name"
          className="mb-1.5 block text-sm font-semibold text-slate-700"
        >
          Shop Name <span className="text-red-600">*</span>
        </label>
        <input
          id="shop-name"
          type="text"
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g. Sharma Kirana & General Store"
          className="min-h-12 w-full rounded-xl border border-slate-300 bg-white px-4 text-base text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 focus:outline-none"
        />
      </div>

      <div>
        <label
          htmlFor="owner-name"
          className="mb-1.5 block text-sm font-semibold text-slate-700"
        >
          Owner Name
        </label>
        <input
          id="owner-name"
          type="text"
          value={ownerName}
          onChange={(e) => setOwnerName(e.target.value)}
          placeholder="e.g. Rajesh Sharma"
          className="min-h-12 w-full rounded-xl border border-slate-300 bg-white px-4 text-base text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 focus:outline-none"
        />
      </div>

      <div>
        <label
          htmlFor="shop-phone"
          className="mb-1.5 block text-sm font-semibold text-slate-700"
        >
          Shop Phone (WhatsApp)
        </label>
        <input
          id="shop-phone"
          type="tel"
          inputMode="tel"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          placeholder="e.g. 9876543210"
          className="min-h-12 w-full rounded-xl border border-slate-300 bg-white px-4 text-base text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 focus:outline-none"
        />
      </div>

      <div>
        <label
          htmlFor="shop-city"
          className="mb-1.5 block text-sm font-semibold text-slate-700"
        >
          Area / City
        </label>
        <input
          id="shop-city"
          type="text"
          value={city}
          onChange={(e) => setCity(e.target.value)}
          placeholder="e.g. Indore, MP"
          className="min-h-12 w-full rounded-xl border border-slate-300 bg-white px-4 text-base text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 focus:outline-none"
        />
      </div>

      <button
        type="submit"
        disabled={loading}
        className="min-h-12 w-full rounded-xl bg-emerald-700 px-4 py-3 text-base font-semibold text-white shadow-xs transition hover:bg-emerald-800 active:bg-emerald-900 disabled:opacity-60"
      >
        {loading ? "Saving your shop..." : "Save & Open My Shop"}
      </button>
    </form>
  );
}

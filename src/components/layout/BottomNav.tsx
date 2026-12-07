"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Home,
  ReceiptIndianRupee,
  Package,
  BookOpen,
  TrendingUp,
} from "lucide-react";
import { useLanguage } from "@/lib/i18n/LanguageProvider";

export function BottomNav() {
  const pathname = usePathname();
  const { dict } = useLanguage();

  const navItems = [
    { href: "/app", label: dict.nav.home, icon: Home, exact: true },
    {
      href: "/app/bill",
      label: dict.nav.bill,
      icon: ReceiptIndianRupee,
      exact: false,
    },
    {
      href: "/app/inventory",
      label: dict.nav.stock,
      icon: Package,
      exact: false,
    },
    {
      href: "/app/udhaar",
      label: dict.nav.udhaar,
      icon: BookOpen,
      exact: false,
    },
    {
      href: "/app/reorder",
      label: dict.nav.reorder,
      icon: TrendingUp,
      exact: false,
    },
  ];

  return (
    <nav
      aria-label="Primary navigation"
      className="fixed right-0 bottom-0 left-0 z-30 mx-auto max-w-lg border-t border-slate-200 bg-white/95 backdrop-blur-xs"
    >
      <div className="grid grid-cols-5">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = item.exact
            ? pathname === item.href
            : pathname.startsWith(item.href);

          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex min-h-14 flex-col items-center justify-center gap-0.5 px-1 py-2 text-[11px] font-semibold transition ${
                isActive
                  ? "text-emerald-700"
                  : "text-slate-500 hover:text-slate-800 active:bg-slate-100"
              }`}
            >
              <Icon className={`h-5 w-5 ${isActive ? "stroke-[2.5]" : ""}`} />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const ADMIN_TABS = [
  { href: "/admin", label: "Operations" },
  { href: "/admin/products", label: "Catalog & Rental" },
  { href: "/admin/events", label: "Events" },
  { href: "/admin/rentals", label: "Rentals" },
  { href: "/admin/payouts", label: "Payouts" },
  { href: "/admin/members", label: "Members" },
];

export function AdminSubNav() {
  const pathname = usePathname();

  return (
    <div className="border-b border-outline bg-surface-container/60">
      <div className="max-w-7xl mx-auto px-4 lg:px-6 h-12 flex items-center justify-between gap-4">
        <div className="flex items-center gap-5 overflow-x-auto">
          <span className="hidden sm:inline-flex px-2 py-0.5 rounded-sm bg-surface border border-outline-strong text-on-surface font-label text-label-sm uppercase tracking-wider shrink-0">
            BASECAMP ADMIN
          </span>
          {ADMIN_TABS.map((tab) => {
            const isActive =
              tab.href === "/admin"
                ? pathname === "/admin"
                : pathname.startsWith(tab.href);
            return (
              <Link
                key={tab.href}
                href={tab.href}
                className={cn(
                  "font-label text-label-md uppercase tracking-wider whitespace-nowrap transition-colors py-3",
                  isActive
                    ? "text-on-surface border-b-2 border-primary"
                    : "text-on-surface-muted hover:text-on-surface"
                )}
              >
                {tab.label}
              </Link>
            );
          })}
        </div>
        <Link
          href="/shop"
          className="hidden md:inline-flex items-center px-3 py-1 rounded border border-outline-strong hover:border-secondary text-on-surface font-label text-label-sm uppercase tracking-wider transition-colors whitespace-nowrap shrink-0"
        >
          Live Storefront
        </Link>
      </div>
    </div>
  );
}

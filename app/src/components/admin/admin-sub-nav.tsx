"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Banknote,
  BarChart3,
  CalendarDays,
  ClipboardCheck,
  ExternalLink,
  Globe,
  Image as ImageIcon,
  MapPin,
  MessageSquare,
  Newspaper,
  Package,
  QrCode,
  ReceiptText,
  SlidersHorizontal,
  Users,
  Video,
  Wrench,
} from "lucide-react";
import { useAuth } from "@/components/auth/auth-context";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { cn } from "@/lib/utils";

interface SidebarItem {
  label: string;
  href: string;
  match?: "exact" | "prefix" | "none";
  icon: React.ComponentType<{ className?: string }>;
  badgeKey?: "moderation";
}

const ECOMMERCE_ITEMS: SidebarItem[] = [
  { label: "Overview", href: "/admin", match: "exact", icon: BarChart3 },
  { label: "Official Inventory", href: "/admin/products", match: "prefix", icon: Package },
  { label: "All Orders", href: "/admin/orders", match: "prefix", icon: ReceiptText },
  { label: "Streamer Rentals", href: "/admin/rentals", match: "prefix", icon: Video },
  {
    label: "Listing Moderation",
    href: "/admin#ops-workspace",
    match: "none",
    icon: ClipboardCheck,
    badgeKey: "moderation",
  },
  { label: "Member Payouts", href: "/admin/payouts", match: "prefix", icon: Banknote },
  { label: "Repair Bookings", href: "/admin/repair-bookings", match: "prefix", icon: Wrench },
  { label: "Payment Settings", href: "/admin/payments", match: "prefix", icon: QrCode },
  { label: "Platform Settings", href: "/admin#fee-settings", match: "none", icon: SlidersHorizontal },
  { label: "Live Storefront", href: "/shop", match: "none", icon: ExternalLink },
];

const CONTENT_ITEMS: SidebarItem[] = [
  { label: "Hero Banners", href: "/admin/banners", match: "prefix", icon: ImageIcon },
  { label: "Events", href: "/admin/events", match: "prefix", icon: CalendarDays },
  { label: "News & Blog", href: "/admin/news", match: "prefix", icon: Newspaper },
  { label: "Fly Spots", href: "/admin/fly-spots", match: "prefix", icon: MapPin },
  { label: "Gallery", href: "/admin/gallery", match: "prefix", icon: ImageIcon },
  { label: "Community Feed", href: "/admin/community", match: "prefix", icon: MessageSquare },
  { label: "Members & Roles", href: "/admin/members", match: "prefix", icon: Users },
  { label: "Site Info & Social", href: "/admin/site-settings", match: "prefix", icon: Globe },
];

export function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { profile } = useAuth();
  const isAdmin = profile?.role === "admin";
  const [pendingCount, setPendingCount] = useState<number>(0);

  useEffect(() => {
    if (!isAdmin || !isSupabaseConfigured()) return;
    const supabase = createClient();

    const fetchPendingCount = () => {
      supabase
        .from("products")
        .select("id", { count: "exact", head: true })
        .eq("moderation_status", "pending_review")
        .then(({ count }) => {
          setPendingCount(count ?? 0);
        });
    };

    fetchPendingCount();

    const handleRefreshEvent = () => fetchPendingCount();
    window.addEventListener("tw:admin-moderation-updated", handleRefreshEvent);

    const channel = supabase
      .channel("admin-sidebar-moderation-badge")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "products" },
        fetchPendingCount
      )
      .subscribe();

    return () => {
      window.removeEventListener("tw:admin-moderation-updated", handleRefreshEvent);
      supabase.removeChannel(channel);
    };
  }, [isAdmin, pathname]);

  const renderSidebarItem = (item: SidebarItem) => {
    const Icon = item.icon;
    const isActive =
      item.match === "exact"
        ? pathname === item.href
        : item.match === "prefix"
          ? pathname.startsWith(item.href)
          : false;

    return (
      <Link
        key={item.label}
        href={item.href}
        className={cn(
          "flex items-center justify-between gap-2 px-4 py-2.5 rounded transition-colors",
          isActive
            ? "bg-surface-container-high border border-outline text-on-surface"
            : "hover:bg-surface-container-high text-on-surface-muted hover:text-on-surface border border-transparent"
        )}
      >
        <span className="flex items-center gap-2.5 min-w-0">
          {isActive && (
            <span
              className="w-1 h-5 bg-primary rounded-sm shrink-0"
              aria-hidden="true"
            />
          )}
          <Icon className="w-[18px] h-[18px] shrink-0" />
          <span className="font-label text-label-md uppercase tracking-wider truncate">
            {item.label}
          </span>
        </span>
        {item.badgeKey === "moderation" && pendingCount > 0 && (
          <span className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full bg-primary text-on-primary font-label text-label-sm tabular-nums">
            {pendingCount}
          </span>
        )}
      </Link>
    );
  };

  return (
    <main className="flex-1 py-8 lg:py-12">
      <div className="max-w-7xl mx-auto px-4 lg:px-6 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Admin Sidebar (Split into 2 panels) */}
        <aside
          aria-label="Admin navigation"
          className="lg:col-span-3 flex flex-col gap-4 lg:sticky lg:top-24"
        >
          {/* Panel 1: E-Commerce */}
          <nav
            aria-label="E-Commerce management"
            className="bg-surface-container border border-outline rounded-lg p-4 flex flex-col gap-1"
          >
            <div className="px-3 pb-2 mb-1 border-b border-outline flex items-center justify-between gap-2">
              <span className="font-label text-label-sm uppercase tracking-wider text-on-surface">
                E-Commerce
              </span>
              <span className="text-[10px] font-semibold uppercase tracking-wider text-on-surface-muted">
                {isAdmin ? "Admin" : "Preview"}
              </span>
            </div>
            {ECOMMERCE_ITEMS.map(renderSidebarItem)}
          </nav>

          {/* Panel 2: Web Content Management */}
          <nav
            aria-label="Web content management"
            className="bg-surface-container border border-outline rounded-lg p-4 flex flex-col gap-1"
          >
            <div className="px-3 pb-2 mb-1 border-b border-outline flex items-center justify-between gap-2">
              <span className="font-label text-label-sm uppercase tracking-wider text-on-surface">
                Web Content Management
              </span>
            </div>
            {CONTENT_ITEMS.map(renderSidebarItem)}
          </nav>
        </aside>

        {/* Main Content Area */}
        <div className="lg:col-span-9 min-w-0 flex flex-col gap-8">
          {children}
        </div>
      </div>
    </main>
  );
}

/** Backwards-compatible alias if imported directly */
export { AdminShell as AdminSubNav };

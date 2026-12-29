"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Banknote,
  BarChart3,
  Bell,
  CalendarDays,
  ClipboardCheck,
  ExternalLink,
  Globe,
  GraduationCap,
  Image as ImageIcon,
  Mail,
  MapPin,
  Megaphone,
  MessageSquare,
  Newspaper,
  Package,
  QrCode,
  ReceiptText,
  ScanLine,
  SlidersHorizontal,
  Users,
  Video,
  Volume2,
  VolumeX,
  Wrench,
  X,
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
  badgeKey?: "moderation" | "orders";
}

const SOUND_STORAGE_KEY = "tw_admin_order_sound";

function playNewOrderChime() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const playTone = (freq: number, start: number, duration: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.exponentialRampToValueAtTime(0.18, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + duration + 0.02);
    };

    playTone(880, now, 0.22);
    playTone(1174.66, now + 0.16, 0.32);
    setTimeout(() => ctx.close().catch(() => { }), 800);
  } catch {
    // Ignore autoplay errors until user interacts
  }
}

const SIDEBAR_GROUPS: { title: string; items: SidebarItem[]; showControls?: boolean }[] = [
  {
    title: "Marketplace & Orders",
    showControls: true,
    items: [
      { label: "Overview", href: "/admin", match: "exact", icon: BarChart3 },
      { label: "Official Inventory", href: "/admin/products", match: "prefix", icon: Package },
      {
        label: "All Orders",
        href: "/admin/orders",
        match: "prefix",
        icon: ReceiptText,
        badgeKey: "orders",
      },
      { label: "QR Pickup Scanner", href: "/admin/pickup", match: "prefix", icon: ScanLine },
      { label: "Streamer Rentals", href: "/admin/rentals", match: "prefix", icon: Video },
      {
        label: "Listing Moderation",
        href: "/admin#ops-workspace",
        match: "none",
        icon: ClipboardCheck,
        badgeKey: "moderation",
      },
      { label: "Member Payouts", href: "/admin/payouts", match: "prefix", icon: Banknote },
      { label: "Live Storefront", href: "/shop", match: "none", icon: ExternalLink },
    ],
  },
  {
    title: "Training & Repair",
    items: [
      { label: "Training & Repair", href: "/admin/services", match: "prefix", icon: GraduationCap },
      { label: "Repair Bookings", href: "/admin/repair-bookings", match: "prefix", icon: Wrench },
    ],
  },
  {
    title: "Content & Media",
    items: [
      { label: "Hero Banners", href: "/admin/banners", match: "prefix", icon: ImageIcon },
      { label: "Promotions", href: "/admin/promotions", match: "prefix", icon: Megaphone },
      { label: "Events", href: "/admin/events", match: "prefix", icon: CalendarDays },
      { label: "News & Blog", href: "/admin/news", match: "prefix", icon: Newspaper },
      { label: "Fly Spots", href: "/admin/fly-spots", match: "prefix", icon: MapPin },
      { label: "Gallery", href: "/admin/gallery", match: "prefix", icon: ImageIcon },
    ],
  },
  {
    title: "Community & Users",
    items: [
      { label: "Community Feed", href: "/admin/community", match: "prefix", icon: MessageSquare },
      { label: "Admin & Pilots", href: "/admin/pilots", match: "prefix", icon: Users },
    ],
  },
  {
    title: "Settings",
    items: [
      { label: "Payment Settings", href: "/admin/payments", match: "prefix", icon: QrCode },
      { label: "Notification Logs", href: "/admin/notifications", match: "prefix", icon: Mail },
      { label: "Platform Settings", href: "/admin#fee-settings", match: "none", icon: SlidersHorizontal },
      { label: "Site Info & Social", href: "/admin/site-settings", match: "prefix", icon: Globe },
    ],
  },
];

export function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { profile } = useAuth();
  const isAdmin = profile?.role === "admin";
  const [pendingCount, setPendingCount] = useState<number>(0);
  const [pendingOrderCount, setPendingOrderCount] = useState<number>(0);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [incomingAlert, setIncomingAlert] = useState<{
    orderNumber: string;
    buyerName?: string;
    total?: number;
  } | null>(null);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(SOUND_STORAGE_KEY);
      if (saved === "0") setSoundEnabled(false);
    } catch {
      // Ignore storage errors
    }
  }, []);

  const toggleSound = useCallback(() => {
    setSoundEnabled((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(SOUND_STORAGE_KEY, next ? "1" : "0");
      } catch {
        // Ignore
      }
      if (next) playNewOrderChime();
      return next;
    });
  }, []);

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

    const fetchPendingOrders = () => {
      supabase
        .from("orders")
        .select("id", { count: "exact", head: true })
        .eq("payment_status", "pending")
        .then(({ count }) => {
          setPendingOrderCount(count ?? 0);
        });
    };

    fetchPendingCount();
    fetchPendingOrders();

    const handleRefreshEvent = () => fetchPendingCount();
    const handleOrdersRefresh = () => fetchPendingOrders();
    window.addEventListener("tw:admin-moderation-updated", handleRefreshEvent);
    window.addEventListener("tw:admin-orders-updated", handleOrdersRefresh);

    const channel = supabase
      .channel("admin-sidebar-moderation-badge")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "products" },
        fetchPendingCount
      )
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "orders" },
        (payload) => {
          fetchPendingOrders();
          const row = payload.new as {
            order_number?: string;
            total_amount?: number;
            shipping_address?: { full_name?: string };
          };
          setIncomingAlert({
            orderNumber: row.order_number || "ORDER BARU",
            buyerName: row.shipping_address?.full_name,
            total: row.total_amount,
          });
          if (soundEnabled) {
            playNewOrderChime();
          }
          window.dispatchEvent(new CustomEvent("tw:admin-orders-updated"));
        }
      )
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "orders" },
        () => {
          fetchPendingOrders();
          window.dispatchEvent(new CustomEvent("tw:admin-orders-updated"));
        }
      )
      .subscribe();

    return () => {
      window.removeEventListener("tw:admin-moderation-updated", handleRefreshEvent);
      window.removeEventListener("tw:admin-orders-updated", handleOrdersRefresh);
      supabase.removeChannel(channel);
    };
  }, [isAdmin, pathname, soundEnabled]);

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
        {item.badgeKey === "orders" && pendingOrderCount > 0 && (
          <span className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full bg-amber-500 text-black font-label text-label-sm font-bold tabular-nums">
            {pendingOrderCount}
          </span>
        )}
      </Link>
    );
  };

  return (
    <main className="flex-1 py-8 lg:py-12">
      <div className="max-w-7xl mx-auto px-4 lg:px-6 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Admin Sidebar (Grouped by category) */}
        <aside
          aria-label="Admin navigation"
          className="lg:col-span-3 flex flex-col gap-4 lg:sticky lg:top-24"
        >
          {SIDEBAR_GROUPS.map((group) => (
            <nav
              key={group.title}
              aria-label={group.title}
              className="bg-surface-container border border-outline rounded-lg p-4 flex flex-col gap-1"
            >
              <div className="px-3 pb-2 mb-1 border-b border-outline flex items-center justify-between gap-2">
                <span className="font-label text-label-sm uppercase tracking-wider text-on-surface">
                  {group.title}
                </span>
                {group.showControls && (
                  <div className="flex items-center gap-1.5">
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={toggleSound}
                        title={
                          soundEnabled
                            ? "Notifikasi suara order aktif (klik untuk mute)"
                            : "Notifikasi suara order dimatikan (klik untuk aktifkan)"
                        }
                        className={cn(
                          "inline-flex items-center gap-1 px-1.5 py-0.5 rounded border text-[10px] font-semibold uppercase cursor-pointer transition-colors",
                          soundEnabled
                            ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-400"
                            : "border-outline bg-surface-deep text-on-surface-muted"
                        )}
                      >
                        {soundEnabled ? (
                          <Volume2 className="w-3 h-3" />
                        ) : (
                          <VolumeX className="w-3 h-3" />
                        )}
                      </button>
                    )}
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-on-surface-muted">
                      {isAdmin ? "Admin" : "Preview"}
                    </span>
                  </div>
                )}
              </div>
              {group.items.map(renderSidebarItem)}
            </nav>
          ))}
        </aside>

        {/* Main Content Area */}
        <div className="lg:col-span-9 min-w-0 flex flex-col gap-8">
          {incomingAlert && (
            <div className="rounded-lg bg-emerald-500/15 border border-emerald-500/50 p-4 flex flex-wrap items-center justify-between gap-3 shadow-lg">
              <div className="flex items-center gap-2.5 min-w-0">
                <Bell className="w-5 h-5 text-emerald-400 shrink-0 animate-bounce" />
                <div className="text-xs sm:text-sm text-on-surface min-w-0">
                  <strong className="text-emerald-400">Order Baru Masuk!</strong>{" "}
                  <span className="font-mono font-semibold">
                    #{incomingAlert.orderNumber}
                  </span>
                  {incomingAlert.buyerName ? ` dari ${incomingAlert.buyerName}` : ""}
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <Link
                  href="/admin/orders"
                  onClick={() => setIncomingAlert(null)}
                  className="px-3 py-1.5 rounded bg-emerald-500 hover:bg-emerald-400 text-black text-[11px] font-bold uppercase tracking-wider"
                >
                  Lihat Order
                </Link>
                <button
                  type="button"
                  onClick={() => setIncomingAlert(null)}
                  aria-label="Tutup notifikasi order baru"
                  className="p-1 rounded border border-emerald-500/40 text-emerald-300 hover:text-white cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
          {children}
        </div>
      </div>
    </main>
  );
}

/** Backwards-compatible alias if imported directly */
export { AdminShell as AdminSubNav };

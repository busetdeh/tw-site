"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  Clock,
  Loader2,
  Package,
  Plus,
  RefreshCw,
  ShoppingBag,
  Upload,
  Wallet,
  X,
} from "lucide-react";
import { useAuth } from "@/components/auth/auth-context";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { uploadUserImage } from "@/lib/supabase/storage";
import { cn, formatRupiah } from "@/lib/utils";
import type { PlatformSettings, Product, SubOrder } from "@/types/database";

const SHIPPING_SLA_HOURS = 12;

interface SellerOrderRow {
  id: string;
  orderNumber: string;
  buyerName: string;
  buyerCity: string;
  courier: string;
  isSelfPickup?: boolean;
  trackingNumber: string;
  subtotal: number;
  fulfillmentStatus: string;
  itemsSummary: string;
  referenceTimestamp?: string;
  isLive?: boolean;
}

function getShippingUrgency(ord: SellerOrderRow, nowMs: number) {
  const needsShipping =
    ord.fulfillmentStatus === "to_process" && !ord.isSelfPickup;
  if (!needsShipping || !ord.referenceTimestamp) {
    return { needsShipping, isOverdue: false, hoursElapsed: 0, remainingHours: SHIPPING_SLA_HOURS };
  }
  const refMs = new Date(ord.referenceTimestamp).getTime();
  if (!Number.isFinite(refMs)) {
    return { needsShipping, isOverdue: false, hoursElapsed: 0, remainingHours: SHIPPING_SLA_HOURS };
  }
  const hoursElapsed = Math.max(0, (nowMs - refMs) / (60 * 60 * 1000));
  const isOverdue = hoursElapsed >= SHIPPING_SLA_HOURS;
  const remainingHours = Math.max(0, Math.ceil(SHIPPING_SLA_HOURS - hoursElapsed));
  return {
    needsShipping,
    isOverdue,
    hoursElapsed: Math.floor(hoursElapsed),
    remainingHours,
  };
}

const DEMO_SELLER_ORDERS: SellerOrderRow[] = [
  {
    id: "so-demo-1",
    orderNumber: "ORD-2026-901",
    buyerName: "@KestrelFPV",
    buyerCity: "Jakarta Selatan",
    courier: "JNE Reguler",
    trackingNumber: "",
    subtotal: 450000,
    fulfillmentStatus: "to_process",
    itemsSummary: "T-Motor F60 Pro V 1950KV (x1)",
  },
];

interface SellerListingRow {
  id: string;
  title: string;
  condition: "New" | "Used";
  price: number;
  stock: number;
  status: "Live" | "Pending Approval" | "Rejected";
  note?: string | null;
}

const DEMO_LISTINGS: SellerListingRow[] = [
  { id: "1", title: "T-Motor F60 Pro V 1950KV", condition: "Used", price: 450000, stock: 2, status: "Live" },
  { id: "2", title: 'ImpulseRC Apex 5" Top Plate', condition: "New", price: 320000, stock: 1, status: "Pending Approval" },
  { id: "3", title: "TBS Crossfire Nano RX", condition: "Used", price: 390000, stock: 1, status: "Rejected", note: "Mohon lampirkan foto kondisi fisik & konektor." },
];

function computeFee(price: number, settings: PlatformSettings): number {
  if (settings.seller_fee_type === "percentage") {
    return Math.round((price * Number(settings.seller_fee_percent)) / 100);
  }
  if (settings.seller_fee_type === "fixed") {
    return Math.min(price, settings.seller_fee_fixed);
  }
  return Math.min(
    price,
    Math.round((price * Number(settings.seller_fee_percent)) / 100) +
      settings.seller_fee_fixed
  );
}

function makeSlug(name: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 48);
  return `${base || "listing"}-${Math.random().toString(36).slice(2, 6)}`;
}

export default function SellerHubPage() {
  const { user, profile, loading: authLoading } = useAuth();
  const [tab, setTab] = useState<"listings" | "orders" | "payouts">("listings");
  const [modalOpen, setModalOpen] = useState(false);
  const [listings, setListings] = useState<SellerListingRow[]>(DEMO_LISTINGS);
  const [feeSettings, setFeeSettings] = useState<PlatformSettings>({
    id: "global",
    seller_fee_type: "percentage",
    seller_fee_percent: 5,
    seller_fee_fixed: 0,
    require_listing_approval: true,
    updated_by: null,
    updated_at: "",
  });

  // Add listing modal state
  const [newTitle, setNewTitle] = useState("");
  const [newCondition, setNewCondition] = useState<"new" | "used">("used");
  const [newPrice, setNewPrice] = useState(500000);
  const [newStock, setNewStock] = useState(1);
  const [newImage, setNewImage] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [sellerOrders, setSellerOrders] = useState<SellerOrderRow[]>(DEMO_SELLER_ORDERS);
  const [trackingInputs, setTrackingInputs] = useState<Record<string, string>>({});
  const [busyOrderId, setBusyOrderId] = useState<string | null>(null);
  const [orderNotice, setOrderNotice] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [realtimeLive, setRealtimeLive] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<Date | null>(null);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 60_000);
    return () => window.clearInterval(id);
  }, []);

  const ordersToShip = sellerOrders.filter(
    (ord) => ord.fulfillmentStatus === "to_process"
  );
  const overdueOrders = ordersToShip.filter(
    (ord) => getShippingUrgency(ord, nowMs).isOverdue
  );

  const feeAmount = computeFee(newPrice, feeSettings);
  const netPayout = Math.max(0, newPrice - feeAmount);

  const feeLabel =
    feeSettings.seller_fee_type === "percentage"
      ? `${feeSettings.seller_fee_percent}%`
      : feeSettings.seller_fee_type === "fixed"
        ? formatRupiah(feeSettings.seller_fee_fixed)
        : `${feeSettings.seller_fee_percent}% + ${formatRupiah(feeSettings.seller_fee_fixed)}`;

  const fetchData = useCallback(async () => {
    if (!isSupabaseConfigured()) return;
    setRefreshing(true);
    try {
    const supabase = createClient();

    const { data: settingsData } = await supabase
      .from("platform_settings")
      .select("*")
      .eq("id", "global")
      .maybeSingle();

    if (settingsData) {
      setFeeSettings(settingsData as PlatformSettings);
    }

    if (!user) return;
    const { data: prods } = await supabase
      .from("products")
      .select("*, product_variants(stock)")
      .eq("seller_id", user.id)
      .order("created_at", { ascending: false });

    if (prods) {
      setListings(
        (prods as (Product & { product_variants?: { stock: number }[] })[]).map(
          (p) => ({
            id: p.id,
            title: p.name,
            condition: p.condition === "used" ? "Used" : "New",
            price: p.base_price,
            stock: p.product_variants?.[0]?.stock ?? 1,
            status:
              p.moderation_status === "approved"
                ? "Live"
                : p.moderation_status === "rejected"
                  ? "Rejected"
                  : "Pending Approval",
            note: p.moderation_note,
          })
        )
      );
    }

    // Load incoming sub_orders for this seller
    const { data: subRaw } = await supabase
      .from("sub_orders")
      .select("*")
      .eq("seller_id", user.id)
      .order("created_at", { ascending: false });

    if (subRaw && subRaw.length > 0) {
      const subs = subRaw as SubOrder[];
      const orderIds = Array.from(new Set(subs.map((s) => s.order_id)));
      const subIds = subs.map((s) => s.id);

      const [ordersRes, itemsRes] = await Promise.all([
        supabase
          .from("orders")
          .select("id, order_number, shipping_address, reviewed_at, created_at")
          .in("id", orderIds),
        supabase
          .from("order_items")
          .select("sub_order_id, product_id, quantity")
          .in("sub_order_id", subIds),
      ]);

      const orderMap = new Map<
        string,
        {
          order_number: string;
          shipping_address: Record<string, string>;
          reviewed_at?: string | null;
          created_at?: string;
        }
      >();
      for (const o of (ordersRes.data ?? []) as {
        id: string;
        order_number: string;
        shipping_address: Record<string, string>;
        reviewed_at?: string | null;
        created_at?: string;
      }[]) {
        orderMap.set(o.id, o);
      }

      const prodIds = Array.from(
        new Set(
          (itemsRes.data ?? []).map((i) =>
            String((i as { product_id: string }).product_id)
          )
        )
      );
      const prodNameMap = new Map<string, string>();
      if (prodIds.length > 0) {
        const { data: pData } = await supabase
          .from("products")
          .select("id, name")
          .in("id", prodIds);
        for (const p of (pData ?? []) as { id: string; name: string }[]) {
          prodNameMap.set(p.id, p.name);
        }
      }

      const summaryMap = new Map<string, string[]>();
      for (const i of (itemsRes.data ?? []) as {
        sub_order_id: string;
        product_id: string;
        quantity: number;
      }[]) {
        const list = summaryMap.get(i.sub_order_id) ?? [];
        list.push(`${prodNameMap.get(i.product_id) || "Item"} (x${i.quantity})`);
        summaryMap.set(i.sub_order_id, list);
      }

      setSellerOrders(
        subs.map((s) => {
          const ord = orderMap.get(s.order_id);
          const addr = ord?.shipping_address || {};
          const courierLabel = s.courier || "Courier";
          return {
            id: s.id,
            orderNumber: ord?.order_number || s.id.slice(0, 8).toUpperCase(),
            buyerName: addr.full_name || "Buyer",
            buyerCity: addr.city || "Indonesia",
            courier: courierLabel,
            isSelfPickup: /self[- ]?pickup|pickup at tw/i.test(courierLabel),
            trackingNumber: s.tracking_number || "",
            subtotal: s.subtotal,
            fulfillmentStatus: s.fulfillment_status,
            itemsSummary: (summaryMap.get(s.id) ?? []).join(", ") || "Order items",
            referenceTimestamp: ord?.reviewed_at || s.updated_at || s.created_at,
            isLive: true,
          };
        })
      );
    } else if (subRaw) {
      setSellerOrders([]);
    }
    setLastSyncedAt(new Date());
    } finally {
      setRefreshing(false);
    }
  }, [user]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Realtime auto-refresh for seller listings, incoming orders, and payouts
  useEffect(() => {
    if (!user || !isSupabaseConfigured()) {
      return;
    }
    const supabase = createClient();
    const channel = supabase
      .channel(`seller-hub-${user.id}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "sub_orders",
          filter: `seller_id=eq.${user.id}`,
        },
        () => {
          fetchData();
        }
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "products",
          filter: `seller_id=eq.${user.id}`,
        },
        () => {
          fetchData();
        }
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "seller_payouts",
          filter: `seller_id=eq.${user.id}`,
        },
        () => {
          fetchData();
        }
      )
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "orders",
        },
        () => {
          fetchData();
        }
      )
      .subscribe((status) => {
        setRealtimeLive(status === "SUBSCRIBED");
      });

    return () => {
      setRealtimeLive(false);
      supabase.removeChannel(channel);
    };
  }, [user, fetchData]);

  const handleSubmitListing = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = newTitle.trim();
    if (!cleanTitle || newPrice <= 0) {
      setErrorMsg("Nama produk dan harga jual wajib diisi.");
      return;
    }

    if (!user || !isSupabaseConfigured()) {
      setListings((prev) => [
        {
          id: `demo-${Date.now()}`,
          title: cleanTitle,
          condition: newCondition === "used" ? "Used" : "New",
          price: newPrice,
          stock: newStock,
          status: "Pending Approval",
        },
        ...prev,
      ]);
      setModalOpen(false);
      setNewTitle("");
      setNewImage(null);
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);
    try {
      const supabase = createClient();
      let imageUrl = "/images/shop/image_3.png";
      if (newImage) {
        const uploaded = await uploadUserImage("products", user.id, newImage);
        imageUrl = uploaded.publicUrl;
      }

      const { data: created, error } = await supabase
        .from("products")
        .insert({
          seller_id: user.id,
          listing_type: "sparepart",
          name: cleanTitle,
          slug: makeSlug(cleanTitle),
          condition: newCondition,
          base_price: newPrice,
          deposit_amount: 0,
          weight_grams: 250,
          origin_city_name: profile?.city_name || "Bandung",
          images: [imageUrl],
          is_active: true,
        })
        .select("id")
        .single();
      if (error) throw error;

      await supabase.from("product_variants").insert({
        product_id: created.id,
        label: newCondition === "used" ? "Used" : "New",
        stock: newStock,
      });

      setModalOpen(false);
      setNewTitle("");
      setNewImage(null);
      await fetchData();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Gagal mengajukan listing.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-surface">
      <Navbar />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 lg:px-6 py-10 flex flex-col gap-6">
        {!authLoading && !user && isSupabaseConfigured() && (
          <div className="rounded-md bg-surface-container border border-primary/60 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-sm text-on-surface">
              Masuk dengan akun member untuk menjual sparepart &amp; memantau status moderasi listing aslimu.
            </p>
            <Link
              href="/login?next=/dashboard/selling"
              className="px-4 py-2 rounded bg-primary hover:bg-primary-hover text-on-primary text-xs font-semibold uppercase tracking-wider shrink-0 w-fit"
            >
              Login
            </Link>
          </div>
        )}

        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-outline pb-6">
          <div className="flex flex-col gap-1">
            <div className="flex flex-wrap items-center gap-2 mb-1">
              <Link href="/dashboard" className="inline-flex items-center gap-1.5 text-xs uppercase font-semibold text-on-surface-muted hover:text-on-surface">
                <ArrowLeft className="w-3.5 h-3.5" /> Member Hub
              </Link>
              {user && isSupabaseConfigured() && (
                <>
                  <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-sm bg-surface-container border border-outline text-[10px] font-semibold uppercase tracking-wider text-on-surface-muted">
                    <span
                      className={cn(
                        "w-1.5 h-1.5 rounded-full",
                        realtimeLive ? "bg-emerald-500 animate-pulse" : "bg-amber-400"
                      )}
                    />
                    {realtimeLive ? "Realtime Live" : "Connecting..."}
                  </span>
                  <button
                    type="button"
                    onClick={() => fetchData()}
                    disabled={refreshing}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-sm bg-surface-container border border-outline text-[10px] font-semibold uppercase text-on-surface-muted hover:text-on-surface cursor-pointer disabled:opacity-60"
                    title={
                      lastSyncedAt
                        ? `Terakhir sinkron: ${lastSyncedAt.toLocaleTimeString("id-ID")}`
                        : "Muat ulang data"
                    }
                  >
                    <RefreshCw className={cn("w-3 h-3", refreshing && "animate-spin")} />
                    Refresh
                  </button>
                </>
              )}
            </div>
            <h1 className="font-headline text-display-md-mobile lg:text-display-md uppercase text-on-surface">
              MY SELLER HUB
            </h1>
            <p className="text-sm text-on-surface-muted">
              Shipping from:{" "}
              <strong className="text-on-surface">
                {profile?.city_name || "Bandung"}
              </strong>{" "}
              • Current Platform Fee:{" "}
              <strong className="text-primary">{feeLabel}</strong>
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setErrorMsg(null);
              setModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded bg-primary hover:bg-primary-hover text-on-primary text-xs font-semibold uppercase tracking-wider cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Add New Listing
          </button>
        </div>

        {/* Overdue Shipping Notification Banner (>12h) */}
        {overdueOrders.length > 0 && (
          <div
            role="alert"
            className="rounded-md bg-primary/15 border border-primary/60 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          >
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-primary shrink-0 mt-0.5" />
              <div className="flex flex-col gap-0.5">
                <p className="text-sm font-semibold text-on-surface">
                  {overdueOrders.length} pesanan melewati batas 12 jam belum dikirim!
                </p>
                <p className="text-xs text-on-surface-muted">
                  Order{" "}
                  <span className="font-mono text-on-surface font-semibold">
                    {overdueOrders.map((o) => `#${o.orderNumber}`).join(", ")}
                  </span>{" "}
                  perlu segera dikirim dan diinput nomor resinya. Pengingat juga dikirim ke email terdaftar.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setTab("orders")}
              className="px-4 py-2 rounded bg-primary hover:bg-primary-hover text-on-primary text-xs font-semibold uppercase tracking-wider shrink-0 w-fit cursor-pointer"
            >
              Proses Sekarang
            </button>
          </div>
        )}

        {/* Summary */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="rounded-md bg-surface-container border border-outline p-5">
            <p className="text-xs uppercase font-semibold text-on-surface-muted">Active Listings</p>
            <p className="font-headline text-headline-lg tabular-nums mt-1">
              {listings.length}
            </p>
          </div>
          <div className={cn(
            "rounded-md bg-surface-container border p-5",
            overdueOrders.length > 0 ? "border-primary" : "border-primary/50"
          )}>
            <p className="text-xs uppercase font-semibold text-primary">Orders to Ship</p>
            <div className="flex items-baseline gap-2 mt-1">
              <p className="font-headline text-headline-lg tabular-nums">
                {ordersToShip.length}
              </p>
              {overdueOrders.length > 0 && (
                <span className="text-[11px] font-semibold uppercase text-primary">
                  ({overdueOrders.length} lewat 12j)
                </span>
              )}
            </div>
          </div>
          <div className="rounded-md bg-surface-container border border-outline p-5">
            <p className="text-xs uppercase font-semibold text-on-surface-muted">Available Payout Balance</p>
            <p className="font-headline text-headline-lg tabular-nums mt-1">
              {user ? "Rp 0" : "Rp 1.250.000"}
            </p>
          </div>
        </div>

        {/* Sidebar + Workspace */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <aside className="lg:col-span-3 flex flex-row lg:flex-col gap-1.5 overflow-x-auto pb-1 lg:pb-0">
            {([
              {
                id: "listings",
                label: "My Listings",
                count: listings.length,
                icon: Package,
              },
              {
                id: "orders",
                label: "Incoming Orders",
                count: sellerOrders.length,
                icon: ShoppingBag,
              },
              {
                id: "payouts",
                label: "Payout History",
                count: null,
                icon: Wallet,
              },
            ] as const).map((t) => {
              const Icon = t.icon;
              const isActive = tab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id)}
                  className={cn(
                    "flex items-center justify-between gap-2.5 px-4 py-2.5 rounded text-xs font-semibold uppercase tracking-wider cursor-pointer whitespace-nowrap shrink-0 transition-colors text-left",
                    isActive
                      ? "bg-surface-container border-l-2 border-primary text-on-surface"
                      : "text-on-surface-muted hover:text-on-surface hover:bg-surface-container/60 border-l-2 border-transparent"
                  )}
                >
                  <span className="inline-flex items-center gap-2.5">
                    <Icon
                      className={cn(
                        "w-4 h-4 shrink-0",
                        isActive ? "text-primary" : "text-on-surface-muted"
                      )}
                    />
                    {t.label}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    {t.id === "orders" && overdueOrders.length > 0 && (
                      <span
                        className="inline-flex h-2 w-2 rounded-full bg-red-400 animate-pulse"
                        aria-label="Pesanan lewat 12 jam"
                      />
                    )}
                    {t.count !== null && (
                      <span
                        className={cn(
                          "px-1.5 py-0.5 rounded-sm text-[10px] tabular-nums",
                          isActive
                            ? "bg-primary/20 text-primary"
                            : "bg-surface border border-outline text-on-surface-muted"
                        )}
                      >
                        {t.count}
                      </span>
                    )}
                  </span>
                </button>
              );
            })}
          </aside>

          <section className="lg:col-span-9 rounded-md bg-surface-container border border-outline p-5 overflow-x-auto">
          {tab === "listings" && (
            listings.length === 0 ? (
              <p className="py-8 text-center text-sm text-on-surface-muted">
                Belum ada listing. Klik <strong>Add New Listing</strong> untuk mulai menjual sparepart FPV.
              </p>
            ) : (
              <table className="w-full text-sm text-left">
                <thead className="text-xs uppercase text-on-surface-muted border-b border-outline">
                  <tr>
                    <th className="py-2.5 pr-4">Product</th>
                    <th className="py-2.5 pr-4">Condition</th>
                    <th className="py-2.5 pr-4">Price</th>
                    <th className="py-2.5 pr-4">Stock</th>
                    <th className="py-2.5">Moderation Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline">
                  {listings.map((l) => (
                    <tr key={l.id}>
                      <td className="py-3 pr-4">
                        <p className="font-medium text-on-surface">{l.title}</p>
                        {l.note && (
                          <p className="text-xs text-primary mt-0.5">
                            Catatan Admin: {l.note}
                          </p>
                        )}
                      </td>
                      <td className="py-3 pr-4 text-on-surface-muted">{l.condition}</td>
                      <td className="py-3 pr-4 tabular-nums">{formatRupiah(l.price)}</td>
                      <td className="py-3 pr-4 tabular-nums">{l.stock}</td>
                      <td className="py-3">
                        <span
                          className={cn(
                            "px-2 py-0.5 rounded-sm text-xs font-semibold uppercase whitespace-nowrap",
                            l.status === "Live" && "bg-secondary text-on-secondary",
                            l.status === "Pending Approval" && "bg-tertiary border border-outline-strong text-on-surface-muted",
                            l.status === "Rejected" && "bg-primary/20 border border-primary/50 text-primary"
                          )}
                        >
                          {l.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )
          )}

          {tab === "orders" && (
            <div className="flex flex-col gap-4">
              {orderNotice && (
                <div className="rounded bg-success/15 border border-success/40 px-3 py-2 text-xs text-green-400">
                  {orderNotice}
                </div>
              )}
              {ordersToShip.length > 0 && (
                <div className="rounded bg-surface border border-outline px-3 py-2 text-xs text-on-surface-muted flex items-center gap-2">
                  <Clock className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span>
                    Mohon kirim pesanan secepatnya (target maksimal{" "}
                    <strong className="text-on-surface">12 jam</strong> setelah pembayaran disetujui). Pesanan yang melewati 12 jam belum diinput resi akan memicu notifikasi ke email &amp; dashboard ini.
                  </span>
                </div>
              )}
              {sellerOrders.length === 0 ? (
                <p className="py-8 text-center text-sm text-on-surface-muted">
                  Belum ada pesanan masuk untuk lapakmu saat ini.
                </p>
              ) : (
                <div className="divide-y divide-outline">
                  {sellerOrders.map((ord) => {
                    const trackingVal =
                      trackingInputs[ord.id] ?? ord.trackingNumber;
                    const urgency = getShippingUrgency(ord, nowMs);
                    return (
                      <div
                        key={ord.id}
                        className={cn(
                          "py-4 first:pt-1 last:pb-1 flex flex-col lg:flex-row lg:items-center justify-between gap-4",
                          urgency.isOverdue && "bg-primary/5 -mx-5 px-5 border-l-2 border-primary"
                        )}
                      >
                        <div className="flex flex-col gap-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="font-semibold text-on-surface">
                              {ord.orderNumber} • {ord.buyerName}
                            </p>
                            <span className="px-2 py-0.5 rounded-sm bg-surface border border-outline-strong text-[10px] font-semibold uppercase text-on-surface-muted">
                              {ord.fulfillmentStatus.replace(/_/g, " ")}
                            </span>
                            {urgency.needsShipping && urgency.isOverdue && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-sm bg-primary/20 border border-primary/60 text-primary text-[10px] font-bold uppercase">
                                <AlertTriangle className="w-3 h-3" />
                                Lewat 12 Jam • {urgency.hoursElapsed}j Menunggu
                              </span>
                            )}
                            {urgency.needsShipping && !urgency.isOverdue && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-sm bg-amber-500/15 border border-amber-500/40 text-amber-300 text-[10px] font-semibold uppercase">
                                <Clock className="w-3 h-3" />
                                Kirim Secepatnya{ord.referenceTimestamp ? ` • Sisa ~${urgency.remainingHours}j` : ""}
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-on-surface-muted">
                            {ord.itemsSummary} • {ord.courier} • {ord.buyerCity} •{" "}
                            <span className="tabular-nums text-on-surface font-medium">
                              {formatRupiah(ord.subtotal)}
                            </span>
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <input
                            type="text"
                            value={trackingVal}
                            onChange={(e) =>
                              setTrackingInputs((prev) => ({
                                ...prev,
                                [ord.id]: e.target.value,
                              }))
                            }
                            placeholder="Input tracking # (Resi)"
                            className="rounded bg-surface border border-outline text-xs px-3 py-2 text-on-surface focus:border-secondary focus:ring-0"
                          />
                          <button
                            type="button"
                            disabled={busyOrderId === ord.id}
                            onClick={async () => {
                              const cleanedTracking = trackingVal.trim();
                              if (!cleanedTracking) {
                                setErrorMsg("Nomor resi wajib diisi sebelum menandai dikirim.");
                                return;
                              }
                              setErrorMsg(null);
                              if (!ord.isLive || !isSupabaseConfigured()) {
                                setSellerOrders((prev) =>
                                  prev.map((row) =>
                                    row.id === ord.id
                                      ? {
                                          ...row,
                                          trackingNumber: cleanedTracking,
                                          fulfillmentStatus: "shipped",
                                        }
                                      : row
                                  )
                                );
                                setOrderNotice(`Resi ${cleanedTracking} disimpan (Demo).`);
                                return;
                              }
                              setBusyOrderId(ord.id);
                              const supabase = createClient();
                              const { error } = await supabase
                                .from("sub_orders")
                                .update({
                                  tracking_number: cleanedTracking,
                                  fulfillment_status: "shipped",
                                })
                                .eq("id", ord.id);
                              setBusyOrderId(null);
                              if (error) {
                                setErrorMsg(error.message);
                                return;
                              }
                              setSellerOrders((prev) =>
                                prev.map((row) =>
                                  row.id === ord.id
                                    ? {
                                        ...row,
                                        trackingNumber: cleanedTracking,
                                        fulfillmentStatus: "shipped",
                                      }
                                    : row
                                )
                              );
                              setOrderNotice(`Pesanan ${ord.orderNumber} ditandai Shipped (Resi: ${cleanedTracking}).`);
                            }}
                            className="px-4 py-2 rounded bg-primary hover:bg-primary-hover disabled:opacity-60 text-on-primary text-xs font-semibold uppercase cursor-pointer"
                          >
                            {busyOrderId === ord.id
                              ? "Saving..."
                              : ord.fulfillmentStatus === "shipped"
                                ? "Update Resi"
                                : "Mark Shipped"}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {tab === "payouts" && (
            <table className="w-full text-sm text-left">
              <thead className="text-xs uppercase text-on-surface-muted border-b border-outline">
                <tr>
                  <th className="py-2.5 pr-4">Order</th>
                  <th className="py-2.5 pr-4">Gross</th>
                  <th className="py-2.5 pr-4">Platform Fee ({feeLabel})</th>
                  <th className="py-2.5 pr-4">Net Payout</th>
                  <th className="py-2.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline">
                <tr>
                  <td className="py-3 pr-4 font-mono text-xs">ORD-2026-840</td>
                  <td className="py-3 pr-4 tabular-nums">Rp 450.000</td>
                  <td className="py-3 pr-4 tabular-nums text-primary">-Rp 22.500</td>
                  <td className="py-3 pr-4 tabular-nums font-semibold">Rp 427.500</td>
                  <td className="py-3">
                    <span className="px-2 py-0.5 rounded-sm bg-tertiary border border-outline-strong text-xs font-semibold uppercase">
                      Transferred (BCA)
                    </span>
                  </td>
                </tr>
              </tbody>
            </table>
          )}
          </section>
        </div>
      </main>

      {/* Add Listing Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs">
          <form
            onSubmit={handleSubmitListing}
            className="w-full max-w-lg rounded-md bg-surface-container border border-outline p-6 flex flex-col gap-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-headline text-headline-md uppercase">Add New Listing</h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Close modal"
                className="text-on-surface-muted hover:text-on-surface cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-on-surface-muted bg-surface p-2.5 rounded border border-outline">
              New member listings require admin approval before going live on the marketplace.
            </p>
            {errorMsg && (
              <p role="alert" className="text-xs text-primary">
                {errorMsg}
              </p>
            )}
            <input
              type="text"
              required
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="Product title (e.g. DJI O3 Air Unit)"
              className="rounded bg-surface border border-outline text-sm px-3 py-2.5 text-on-surface focus:border-secondary focus:ring-0"
            />
            <div className="grid grid-cols-3 gap-3">
              <select
                value={newCondition}
                onChange={(e) => setNewCondition(e.target.value as "new" | "used")}
                className="rounded bg-surface border border-outline text-sm px-3 py-2.5 text-on-surface"
              >
                <option value="used">Used</option>
                <option value="new">New</option>
              </select>
              <input
                type="number"
                required
                min={1000}
                value={newPrice}
                onChange={(e) => setNewPrice(Math.max(0, Number(e.target.value) || 0))}
                placeholder="Price (Rp)"
                className="rounded bg-surface border border-outline text-sm px-3 py-2.5 text-on-surface tabular-nums"
              />
              <input
                type="number"
                required
                min={1}
                value={newStock}
                onChange={(e) => setNewStock(Math.max(1, Number(e.target.value) || 1))}
                placeholder="Stock"
                className="rounded bg-surface border border-outline text-sm px-3 py-2.5 text-on-surface tabular-nums"
              />
            </div>

            {user && (
              <label className="inline-flex items-center gap-2 px-3 py-2 rounded border border-outline bg-surface text-xs text-on-surface-muted hover:text-on-surface cursor-pointer w-fit">
                <Upload className="w-3.5 h-3.5" />
                <span>{newImage ? newImage.name : "Upload Foto (Auto WebP)"}</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={(e) => setNewImage(e.target.files?.[0] ?? null)}
                  className="sr-only"
                />
              </label>
            )}

            {/* Live Platform Fee Preview */}
            <div className="rounded bg-surface border border-outline p-4 text-xs flex flex-col gap-1.5">
              <div className="flex justify-between text-on-surface-muted">
                <span>Selling Price</span>
                <span className="tabular-nums text-on-surface">{formatRupiah(newPrice)}</span>
              </div>
              <div className="flex justify-between text-on-surface-muted">
                <span>Platform Service Fee ({feeLabel})</span>
                <span className="tabular-nums text-primary">-{formatRupiah(feeAmount)}</span>
              </div>
              <div className="flex justify-between pt-2 border-t border-outline font-semibold text-sm text-on-surface">
                <span>Est. Net Payout</span>
                <span className="tabular-nums">{formatRupiah(netPayout)}</span>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded bg-primary hover:bg-primary-hover disabled:opacity-60 text-on-primary text-xs font-semibold uppercase tracking-wider cursor-pointer"
            >
              {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
              Submit for Approval
            </button>
          </form>
        </div>
      )}

      <Footer />
    </div>
  );
}

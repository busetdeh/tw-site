"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { CheckCircle2, Loader2, RefreshCw, Search, Wallet } from "lucide-react";
import { useAuth } from "@/components/auth/auth-context";
import { AdminShell } from "@/components/admin/admin-sub-nav";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { cn, formatRupiah } from "@/lib/utils";
import type { Order, PlatformSettings, SubOrder } from "@/types/database";

interface AdminOrderView {
  id: string;
  orderNumber: string;
  buyerName: string;
  buyerCity: string;
  buyerWhatsapp: string;
  paymentMethod: string;
  paymentStatus: Order["payment_status"];
  totalAmount: number;
  depositTotal: number;
  createdAt: string;
  subOrders: {
    id: string;
    sellerId: string;
    sellerLabel: string;
    courier: string;
    trackingNumber: string | null;
    subtotal: number;
    fulfillmentStatus: SubOrder["fulfillment_status"];
    hasPayout: boolean;
  }[];
}

function calcPlatformFee(amount: number, s: PlatformSettings): number {
  if (s.seller_fee_type === "percentage") {
    return Math.round((amount * Number(s.seller_fee_percent)) / 100);
  }
  if (s.seller_fee_type === "fixed") {
    return Math.min(amount, s.seller_fee_fixed);
  }
  return Math.min(
    amount,
    Math.round((amount * Number(s.seller_fee_percent)) / 100) + s.seller_fee_fixed
  );
}

export default function AdminOrdersPage() {
  const { profile, loading: authLoading } = useAuth();
  const isAdmin = profile?.role === "admin";

  const [orders, setOrders] = useState<AdminOrderView[]>([]);
  const [feeSettings, setFeeSettings] = useState<PlatformSettings>({
    id: "global",
    seller_fee_type: "percentage",
    seller_fee_percent: 5,
    seller_fee_fixed: 0,
    require_listing_approval: true,
    updated_by: null,
    updated_at: "",
  });
  const [usingLiveData, setUsingLiveData] = useState(false);
  const [loading, setLoading] = useState(false);
  const [statusFilter, setStatusFilter] = useState<"all" | Order["payment_status"]>("all");
  const [search, setSearch] = useState("");
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setErrorMsg(null);
    setToast(msg);
    setTimeout(() => setToast((prev) => (prev === msg ? null : prev)), 3000);
  };

  const fetchOrders = useCallback(async () => {
    if (!isSupabaseConfigured() || !isAdmin) return;
    setLoading(true);
    try {
      const supabase = createClient();
      const [ordersRes, subsRes, payoutsRes, settingsRes] = await Promise.all([
        supabase.from("orders").select("*").order("created_at", { ascending: false }).limit(50),
        supabase.from("sub_orders").select("*"),
        supabase.from("seller_payouts").select("sub_order_id"),
        supabase.from("platform_settings").select("*").eq("id", "global").maybeSingle(),
      ]);

      if (ordersRes.error) {
        setUsingLiveData(false);
        return;
      }

      if (settingsRes.data) {
        setFeeSettings(settingsRes.data as PlatformSettings);
      }

      const rawOrders = (ordersRes.data ?? []) as Order[];
      const rawSubs = (subsRes.data ?? []) as SubOrder[];
      const payoutSubIds = new Set(
        (payoutsRes.data ?? []).map((p) => String((p as { sub_order_id: string }).sub_order_id))
      );

      const sellerIds = Array.from(new Set(rawSubs.map((s) => s.seller_id)));
      const sellerMap = new Map<string, string>();
      if (sellerIds.length > 0) {
        const { data: pilots } = await supabase
          .from("public_pilots")
          .select("id, callsign")
          .in("id", sellerIds);
        for (const p of (pilots ?? []) as { id: string; callsign: string }[]) {
          sellerMap.set(p.id, `@${p.callsign}`);
        }
      }

      const subsByOrder = new Map<string, SubOrder[]>();
      for (const s of rawSubs) {
        const list = subsByOrder.get(s.order_id) ?? [];
        list.push(s);
        subsByOrder.set(s.order_id, list);
      }

      setOrders(
        rawOrders.map((o) => {
          const addr = o.shipping_address || {};
          return {
            id: o.id,
            orderNumber: o.order_number,
            buyerName: addr.full_name || "Buyer",
            buyerCity: addr.city || "Indonesia",
            buyerWhatsapp: addr.whatsapp || "—",
            paymentMethod: (o.payment_method || "qris").toUpperCase(),
            paymentStatus: o.payment_status,
            totalAmount: o.total_amount,
            depositTotal: o.deposit_total,
            createdAt: o.created_at,
            subOrders: (subsByOrder.get(o.id) ?? []).map((s) => ({
              id: s.id,
              sellerId: s.seller_id,
              sellerLabel: sellerMap.get(s.seller_id) || "Seller",
              courier: s.courier || "Courier",
              trackingNumber: s.tracking_number,
              subtotal: s.subtotal,
              fulfillmentStatus: s.fulfillment_status,
              hasPayout: payoutSubIds.has(s.id),
            })),
          };
        })
      );
      setUsingLiveData(true);
    } finally {
      setLoading(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  const handleMarkPaid = async (order: AdminOrderView) => {
    setBusyKey(`pay-${order.id}`);
    setErrorMsg(null);
    const supabase = createClient();

    const { error } = await supabase
      .from("orders")
      .update({ payment_status: "paid" })
      .eq("id", order.id);

    if (error) {
      setBusyKey(null);
      setErrorMsg(error.message);
      return;
    }

    await supabase
      .from("sub_orders")
      .update({ fulfillment_status: "to_process" })
      .eq("order_id", order.id)
      .eq("fulfillment_status", "waiting_payment");

    setBusyKey(null);
    showToast(`Order ${order.orderNumber} ditandai PAID — sub-orders siap diproses penjual.`);
    fetchOrders();
  };

  const handleGeneratePayout = async (
    order: AdminOrderView,
    sub: AdminOrderView["subOrders"][number]
  ) => {
    setBusyKey(`payout-${sub.id}`);
    setErrorMsg(null);
    const supabase = createClient();

    const fee = calcPlatformFee(sub.subtotal, feeSettings);
    const net = Math.max(0, sub.subtotal - fee);

    const { error: payoutErr } = await supabase.from("seller_payouts").insert({
      seller_id: sub.sellerId,
      sub_order_id: sub.id,
      gross_amount: sub.subtotal,
      platform_fee_snapshot: {
        fee_type: feeSettings.seller_fee_type,
        fee_percent: feeSettings.seller_fee_percent,
        fee_fixed: feeSettings.seller_fee_fixed,
      },
      platform_fee: fee,
      net_amount: net,
      payout_status: "pending",
    });

    if (payoutErr) {
      setBusyKey(null);
      setErrorMsg(payoutErr.message);
      return;
    }

    await supabase
      .from("sub_orders")
      .update({ fulfillment_status: "completed" })
      .eq("id", sub.id);

    setBusyKey(null);
    showToast(
      `Payout ${formatRupiah(net)} untuk ${sub.sellerLabel} (Order ${order.orderNumber}) berhasil dibuat!`
    );
    fetchOrders();
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((o) => {
      if (statusFilter !== "all" && o.paymentStatus !== statusFilter) return false;
      if (
        q &&
        !o.orderNumber.toLowerCase().includes(q) &&
        !o.buyerName.toLowerCase().includes(q) &&
        !o.buyerCity.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [orders, statusFilter, search]);

  return (
    <div className="min-h-screen flex flex-col bg-surface">
      <Navbar />
      <AdminShell>
        {!authLoading && !isAdmin && isSupabaseConfigured() && (
          <div className="rounded-md bg-surface-container border border-primary/60 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-sm text-on-surface">
              Login sebagai <strong>admin</strong> untuk memantau seluruh transaksi, verifikasi pembayaran manual, dan membuat payout penjual.
            </p>
            <Link
              href="/login?next=/admin/orders"
              className="px-4 py-2 rounded bg-primary text-on-primary text-xs font-semibold uppercase tracking-wider shrink-0 w-fit"
            >
              Login Admin
            </Link>
          </div>
        )}

        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-outline pb-6">
          <div className="flex flex-col gap-1">
            <div className="flex items-center gap-2 mb-1">
              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-sm bg-surface-container border border-outline text-[11px] font-semibold uppercase tracking-wider text-on-surface-muted">
                <span
                  className={cn(
                    "w-1.5 h-1.5 rounded-full",
                    usingLiveData ? "bg-green-500 animate-pulse" : "bg-primary"
                  )}
                />
                {usingLiveData ? "Supabase Live" : "Admin Only"}
              </span>
              {isAdmin && (
                <button
                  type="button"
                  onClick={fetchOrders}
                  disabled={loading}
                  className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-sm bg-surface-container border border-outline text-[11px] font-semibold uppercase text-on-surface-muted hover:text-on-surface cursor-pointer"
                >
                  <RefreshCw className={cn("w-3 h-3", loading && "animate-spin")} />
                  Refresh
                </button>
              )}
            </div>
            <h1 className="font-headline text-headline-lg-mobile lg:text-headline-lg uppercase text-on-surface">
              ALL ORDERS &amp; ESCROW
            </h1>
            <p className="text-sm text-on-surface-muted">
              Verifikasi pembayaran manual (sebelum Midtrans/Xendit aktif), pantau pengiriman per seller, dan terbitkan payout bersih setelah potong biaya layanan.
            </p>
          </div>
        </div>

        {toast && (
          <div className="rounded bg-success/15 border border-success/40 px-4 py-2.5 text-sm text-green-400">
            {toast}
          </div>
        )}
        {errorMsg && (
          <div className="rounded bg-primary/15 border border-primary/40 px-4 py-2.5 text-sm text-primary">
            {errorMsg}
          </div>
        )}

        {/* Filters */}
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-on-surface-muted absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nomor order, pembeli, kota..."
              className="w-full rounded bg-surface-container border border-outline focus:border-secondary focus:ring-0 text-sm text-on-surface pl-9 pr-3 py-2"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as "all" | Order["payment_status"])}
            className="rounded bg-surface-container border border-outline text-sm text-on-surface px-3 py-2"
          >
            <option value="all">Semua Status Bayar</option>
            <option value="pending">Pending</option>
            <option value="paid">Paid</option>
            <option value="expired">Expired</option>
            <option value="failed">Failed</option>
          </select>
        </div>

        {loading && orders.length === 0 ? (
          <div className="py-12 flex items-center justify-center gap-2 text-sm text-on-surface-muted">
            <Loader2 className="w-4 h-4 animate-spin" /> Memuat seluruh order...
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-md bg-surface-container border border-dashed border-outline p-10 text-center text-sm text-on-surface-muted">
            Belum ada transaksi order yang cocok dengan filter.
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            {filtered.map((order) => (
              <div
                key={order.id}
                className="rounded-lg bg-surface-container border border-outline p-5 flex flex-col gap-4"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-outline pb-3">
                  <div className="flex flex-col gap-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        href={`/orders/status/${encodeURIComponent(order.orderNumber)}`}
                        className="font-mono text-sm font-bold text-on-surface hover:text-primary"
                      >
                        #{order.orderNumber}
                      </Link>
                      <span
                        className={cn(
                          "px-2 py-0.5 rounded-sm text-[10px] font-bold uppercase",
                          order.paymentStatus === "paid" && "bg-success/20 text-green-400",
                          order.paymentStatus === "pending" && "bg-amber-500/20 text-amber-300",
                          (order.paymentStatus === "expired" || order.paymentStatus === "failed") &&
                            "bg-primary/15 text-primary"
                        )}
                      >
                        {order.paymentStatus}
                      </span>
                      <span className="text-xs text-on-surface-muted">
                        {order.paymentMethod}
                      </span>
                    </div>
                    <p className="text-xs text-on-surface-muted">
                      Buyer: <strong className="text-on-surface">{order.buyerName}</strong> • {order.buyerCity} • {order.buyerWhatsapp}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <div className="text-right">
                      <p className="font-headline text-headline-sm text-on-surface tabular-nums">
                        {formatRupiah(order.totalAmount)}
                      </p>
                      {order.depositTotal > 0 && (
                        <p className="text-[11px] text-primary tabular-nums">
                          Termasuk deposit {formatRupiah(order.depositTotal)}
                        </p>
                      )}
                    </div>

                    {order.paymentStatus === "pending" && (
                      <button
                        type="button"
                        disabled={busyKey === `pay-${order.id}`}
                        onClick={() => handleMarkPaid(order)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded bg-primary hover:bg-primary-hover text-on-primary text-xs font-semibold uppercase tracking-wider cursor-pointer disabled:opacity-60"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Mark Paid
                      </button>
                    )}
                  </div>
                </div>

                {/* Sub Orders */}
                <div className="divide-y divide-outline">
                  {order.subOrders.map((sub) => (
                    <div
                      key={sub.id}
                      className="py-2.5 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                    >
                      <div className="flex flex-col gap-0.5">
                        <span className="text-on-surface font-semibold">
                          Seller {sub.sellerLabel} • {formatRupiah(sub.subtotal)}
                        </span>
                        <span className="text-on-surface-muted">
                          {sub.courier}
                          {sub.trackingNumber ? ` • Resi: ${sub.trackingNumber}` : ""} • Status:{" "}
                          <strong className="uppercase text-on-surface">
                            {sub.fulfillmentStatus.replace(/_/g, " ")}
                          </strong>
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        {sub.hasPayout ? (
                          <span className="px-2 py-1 rounded-sm bg-success/15 border border-success/40 text-green-400 font-semibold uppercase text-[10px]">
                            Payout Dibuat
                          </span>
                        ) : order.paymentStatus === "paid" ? (
                          <button
                            type="button"
                            disabled={busyKey === `payout-${sub.id}`}
                            onClick={() => handleGeneratePayout(order, sub)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded bg-surface-deep border border-outline-strong hover:border-secondary text-on-surface font-semibold uppercase text-[10px] cursor-pointer disabled:opacity-60"
                          >
                            <Wallet className="w-3 h-3" />
                            Generate Payout
                          </button>
                        ) : null}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </AdminShell>
      <Footer />
    </div>
  );
}

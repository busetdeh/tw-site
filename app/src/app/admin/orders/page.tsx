"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Loader2,
  MapPin,
  Package,
  Printer,
  RefreshCw,
  ScanLine,
  Search,
  Truck,
  Wallet,
  X,
  XCircle,
} from "lucide-react";
import { useAuth } from "@/components/auth/auth-context";
import { AdminShell } from "@/components/admin/admin-sub-nav";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { Pagination } from "@/components/ui/pagination";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { cn, formatRupiah } from "@/lib/utils";
import type { Order, OrderItem, PlatformSettings, Product, SubOrder } from "@/types/database";

interface AdminOrderView {
  id: string;
  orderNumber: string;
  buyerName: string;
  buyerCity: string;
  buyerAddress: string;
  buyerPostalCode: string;
  buyerEmail: string;
  buyerWhatsapp: string;
  paymentMethod: string;
  paymentStatus: Order["payment_status"];
  paymentRef: string | null;
  rejectionReason: string | null;
  totalAmount: number;
  depositTotal: number;
  createdAt: string;
  subOrders: {
    id: string;
    sellerId: string;
    sellerLabel: string;
    courier: string;
    isSelfPickup: boolean;
    trackingNumber: string | null;
    trackingUrl: string | null;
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

const ORDERS_PER_PAGE = 10;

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
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(ORDERS_PER_PAGE);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [trackingDrafts, setTrackingDrafts] = useState<
    Record<string, { number: string; url: string }>
  >({});
  const [quickOrder, setQuickOrder] = useState<AdminOrderView | null>(null);
  const [quickItems, setQuickItems] = useState<
    {
      id: string;
      name: string;
      image: string;
      qty: number;
      unitPrice: number;
      notes: string | null;
      courier: string;
      isSelfPickup: boolean;
    }[]
  >([]);
  const [quickLoading, setQuickLoading] = useState(false);
  const [copiedAddr, setCopiedAddr] = useState(false);

  const openQuickView = async (order: AdminOrderView) => {
    setQuickOrder(order);
    setQuickItems([]);
    setCopiedAddr(false);
    const subIds = order.subOrders.map((s) => s.id);
    if (!isSupabaseConfigured() || subIds.length === 0) return;

    setQuickLoading(true);
    try {
      const supabase = createClient();
      const { data: itemRows } = await supabase
        .from("order_items")
        .select("*")
        .in("sub_order_id", subIds);
      const items = (itemRows ?? []) as OrderItem[];
      const prodIds = Array.from(new Set(items.map((i) => i.product_id)));
      const prodMap = new Map<string, Product>();
      if (prodIds.length > 0) {
        const { data: prods } = await supabase
          .from("products")
          .select("*")
          .in("id", prodIds);
        for (const p of (prods ?? []) as Product[]) {
          prodMap.set(p.id, p);
        }
      }
      const subMap = new Map(order.subOrders.map((s) => [s.id, s]));
      setQuickItems(
        items.map((i) => {
          const prod = prodMap.get(i.product_id);
          const sub = subMap.get(i.sub_order_id);
          return {
            id: i.id,
            name: prod?.name || "Produk",
            image: prod?.images?.[0] || "/images/orders/image_1.png",
            qty: i.quantity,
            unitPrice: i.unit_price,
            notes: i.custom_notes,
            courier: sub?.courier || "Courier",
            isSelfPickup: Boolean(sub?.isSelfPickup),
          };
        })
      );
    } finally {
      setQuickLoading(false);
    }
  };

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
            buyerAddress: addr.address || "—",
            buyerPostalCode: addr.postal_code || "",
            buyerEmail: addr.email || "",
            buyerWhatsapp: addr.whatsapp || "—",
            paymentMethod: (o.payment_method || "qris").toUpperCase(),
            paymentStatus: o.payment_status,
            paymentRef: o.payment_ref || null,
            rejectionReason: o.rejection_reason || null,
            totalAmount: o.total_amount,
            depositTotal: o.deposit_total,
            createdAt: o.created_at,
            subOrders: (subsByOrder.get(o.id) ?? []).map((s) => ({
              id: s.id,
              sellerId: s.seller_id,
              sellerLabel: sellerMap.get(s.seller_id) || "Seller",
              courier: s.courier || "Courier",
              isSelfPickup: /self[- ]?pickup|pickup at tw/i.test(s.courier || ""),
              trackingNumber: s.tracking_number,
              trackingUrl: s.tracking_url || null,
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
    const onRealtime = () => fetchOrders();
    window.addEventListener("tw:admin-orders-updated", onRealtime);
    return () => window.removeEventListener("tw:admin-orders-updated", onRealtime);
  }, [fetchOrders]);

  const handleMarkPaid = async (order: AdminOrderView) => {
    setBusyKey(`pay-${order.id}`);
    setErrorMsg(null);
    const supabase = createClient();

    let { error } = await supabase
      .from("orders")
      .update({
        payment_status: "paid",
        rejection_reason: null,
        reviewed_at: new Date().toISOString(),
      })
      .eq("id", order.id);

    // Fallback if optional migration columns haven't been added yet
    if (error?.message?.includes("column")) {
      const retry = await supabase
        .from("orders")
        .update({ payment_status: "paid" })
        .eq("id", order.id);
      error = retry.error;
    }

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
    window.dispatchEvent(new CustomEvent("tw:admin-orders-updated"));
    fetch("/api/notifications/order", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        event: "approved",
        orderId: order.id,
        isSelfPickup:
          order.subOrders.length > 0 &&
          order.subOrders.every((s) => s.isSelfPickup),
      }),
    }).catch(() => {});
    showToast(`Order ${order.orderNumber} disetujui (PAID) — siap diproses / diambil.`);
    fetchOrders();
  };

  const handleRejectOrder = async (order: AdminOrderView) => {
    const reason = rejectReason.trim() || "Bukti transaksi tidak valid atau tidak sesuai total tagihan.";
    setBusyKey(`reject-${order.id}`);
    setErrorMsg(null);
    const supabase = createClient();

    let { error } = await supabase
      .from("orders")
      .update({
        payment_status: "failed",
        rejection_reason: reason,
        reviewed_at: new Date().toISOString(),
      })
      .eq("id", order.id);

    if (error?.message?.includes("column")) {
      const retry = await supabase
        .from("orders")
        .update({ payment_status: "failed" })
        .eq("id", order.id);
      error = retry.error;
    }

    if (error) {
      setBusyKey(null);
      setErrorMsg(error.message);
      return;
    }

    await supabase
      .from("sub_orders")
      .update({ fulfillment_status: "cancelled" })
      .eq("order_id", order.id);

    setBusyKey(null);
    setRejectingId(null);
    setRejectReason("");
    window.dispatchEvent(new CustomEvent("tw:admin-orders-updated"));
    fetch("/api/notifications/order", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        event: "rejected",
        orderId: order.id,
        reason,
      }),
    }).catch(() => {});
    showToast(`Order ${order.orderNumber} ditolak (FAILED).`);
    fetchOrders();
  };

  const handleSaveTracking = async (
    order: AdminOrderView,
    sub: AdminOrderView["subOrders"][number]
  ) => {
    const draft = trackingDrafts[sub.id] ?? {
      number: sub.trackingNumber || "",
      url: sub.trackingUrl || "",
    };
    const num = draft.number.trim();
    const url = draft.url.trim();
    if (!num) {
      setErrorMsg("Masukkan nomor resi kurir terlebih dahulu.");
      return;
    }

    setBusyKey(`ship-${sub.id}`);
    setErrorMsg(null);
    const supabase = createClient();

    let { error } = await supabase
      .from("sub_orders")
      .update({
        fulfillment_status: "shipped",
        tracking_number: num,
        tracking_url: url || null,
        shipped_at: new Date().toISOString(),
      })
      .eq("id", sub.id);

    if (error?.message?.includes("column")) {
      const retry = await supabase
        .from("sub_orders")
        .update({
          fulfillment_status: "shipped",
          tracking_number: num,
        })
        .eq("id", sub.id);
      error = retry.error;
    }

    setBusyKey(null);
    if (error) {
      setErrorMsg(error.message);
      return;
    }
    fetch("/api/notifications/order", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        event: "shipped",
        orderId: order.id,
        courier: sub.courier,
        trackingNumber: num,
        trackingUrl: url || undefined,
      }),
    }).catch(() => {});
    showToast(`Resi ${num} untuk Order ${order.orderNumber} tersimpan & status DIKIRIM.`);
    fetchOrders();
  };

  const handleMarkCompleted = async (
    order: AdminOrderView,
    sub: AdminOrderView["subOrders"][number]
  ) => {
    setBusyKey(`complete-${sub.id}`);
    setErrorMsg(null);
    const supabase = createClient();

    const { error } = await supabase
      .from("sub_orders")
      .update({ fulfillment_status: "completed" })
      .eq("id", sub.id);

    setBusyKey(null);
    if (error) {
      setErrorMsg(error.message);
      return;
    }
    fetch("/api/notifications/order", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        event: "completed",
        orderId: order.id,
        isSelfPickup: sub.isSelfPickup,
      }),
    }).catch(() => {});
    showToast(`Order ${order.orderNumber} (${sub.sellerLabel}) ditandai SELESAI.`);
    fetchOrders();
  };

  const handlePrintLabel = (order: AdminOrderView) => {
    const win = window.open("", "_blank", "width=460,height=640");
    if (!win) {
      setErrorMsg("Popup print diblokir browser. Izinkan popup untuk mencetak label.");
      return;
    }
    const itemsHtml = quickItems
      .map(
        (i) =>
          `<tr><td style="padding:4px 0;border-bottom:1px dashed #ccc;">${i.name}${
            i.notes ? ` <span style="color:#666;">(${i.notes})</span>` : ""
          }</td><td style="padding:4px 0;border-bottom:1px dashed #ccc;text-align:right;white-space:nowrap;">x${i.qty}</td></tr>`
      )
      .join("");
    const courierLabel = order.subOrders.map((s) => s.courier).join(", ") || "Kurir";
    win.document.write(`<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Label Pengiriman #${order.orderNumber}</title>
  <style>
    @page { size: A6 portrait; margin: 8mm; }
    body { font-family: Arial, sans-serif; color: #000; margin: 0; font-size: 12px; }
    .box { border: 2px solid #000; padding: 12px; }
    .head { display: flex; justify-content: space-between; align-items: center; border-bottom: 2px solid #000; padding-bottom: 8px; margin-bottom: 10px; }
    .brand { font-weight: 800; font-size: 14px; letter-spacing: 0.5px; }
    .ref { font-family: monospace; font-weight: 700; font-size: 13px; }
    .label { font-size: 10px; text-transform: uppercase; color: #555; font-weight: 700; margin-bottom: 2px; }
    .recipient { margin-bottom: 10px; padding-bottom: 10px; border-bottom: 1px solid #000; line-height: 1.45; }
    table { width: 100%; border-collapse: collapse; font-size: 11px; margin-top: 4px; }
    .courier { margin-top: 10px; padding: 6px 8px; background: #f2f2f2; font-weight: 700; font-size: 11px; }
  </style>
</head>
<body>
  <div class="box">
    <div class="head">
      <div class="brand">THROTTLE WARRIORS</div>
      <div class="ref">#${order.orderNumber}</div>
    </div>
    <div class="recipient">
      <div class="label">Penerima</div>
      <div style="font-size:14px;font-weight:700;">${order.buyerName}</div>
      <div>${order.buyerWhatsapp}</div>
      <div style="margin-top:4px;">${order.buyerAddress}</div>
      <div>${order.buyerCity}${order.buyerPostalCode ? ` ${order.buyerPostalCode}` : ""}</div>
    </div>
    <div class="label">Daftar Barang (${quickItems.length})</div>
    <table>${itemsHtml || "<tr><td>Lihat detail order</td></tr>"}</table>
    <div class="courier">Pengiriman: ${courierLabel}</div>
  </div>
  <script>window.onload = () => { window.print(); };</script>
</body>
</html>`);
    win.document.close();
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
            {filtered
              .slice(
                (Math.min(currentPage, Math.max(1, Math.ceil(filtered.length / pageSize))) - 1) *
                  pageSize,
                Math.min(currentPage, Math.max(1, Math.ceil(filtered.length / pageSize))) *
                  pageSize
              )
              .map((order) => (
              <div
                key={order.id}
                className="rounded-lg bg-surface-container border border-outline p-5 flex flex-col gap-4"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-outline pb-3">
                  <div className="flex flex-col gap-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => openQuickView(order)}
                        className="font-mono text-sm font-bold text-on-surface hover:text-primary underline-offset-4 hover:underline cursor-pointer"
                        title="Lihat ringkasan produk & alamat penerima"
                      >
                        #{order.orderNumber}
                      </button>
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
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          disabled={busyKey === `pay-${order.id}`}
                          onClick={() => handleMarkPaid(order)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold uppercase tracking-wider cursor-pointer disabled:opacity-60"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Approve (Paid)
                        </button>
                        <button
                          type="button"
                          disabled={busyKey === `reject-${order.id}`}
                          onClick={() => {
                            setRejectingId((prev) => (prev === order.id ? null : order.id));
                            setRejectReason("");
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded border border-primary/60 text-primary hover:bg-primary hover:text-on-primary text-xs font-semibold uppercase tracking-wider cursor-pointer disabled:opacity-60"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          Reject
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {/* Proof of Payment & Reject Reason Form */}
                {(order.paymentRef?.startsWith("http") || order.rejectionReason || rejectingId === order.id) && (
                  <div className="flex flex-col sm:flex-row gap-4 items-start rounded-md bg-surface-deep border border-outline p-3.5">
                    {order.paymentRef?.startsWith("http") && (
                      <a
                        href={order.paymentRef}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="relative w-24 h-24 rounded border border-outline-strong overflow-hidden bg-black shrink-0 hover:border-primary"
                        title="Klik untuk membuka bukti transaksi"
                      >
                        <Image
                          src={order.paymentRef}
                          alt={`Bukti ${order.orderNumber}`}
                          fill
                          sizes="96px"
                          unoptimized
                          className="object-cover"
                        />
                      </a>
                    )}
                    <div className="flex-1 min-w-0 flex flex-col gap-2 text-xs">
                      {order.paymentRef?.startsWith("http") && (
                        <a
                          href={order.paymentRef}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-emerald-400 hover:underline font-semibold uppercase w-fit"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          Lihat Bukti Transaksi Full Size
                        </a>
                      )}
                      {order.rejectionReason && (
                        <p className="text-primary">
                          <strong>Alasan penolakan:</strong> {order.rejectionReason}
                        </p>
                      )}
                      {rejectingId === order.id && (
                        <div className="flex flex-col sm:flex-row gap-2 pt-1">
                          <input
                            type="text"
                            value={rejectReason}
                            onChange={(e) => setRejectReason(e.target.value)}
                            placeholder="Alasan penolakan (mis. nominal tidak sesuai / bukti buram)..."
                            className="flex-1 rounded bg-surface border border-outline focus:border-primary focus:ring-0 text-xs text-on-surface px-3 py-1.5"
                          />
                          <button
                            type="button"
                            disabled={busyKey === `reject-${order.id}`}
                            onClick={() => handleRejectOrder(order)}
                            className="px-3 py-1.5 rounded bg-primary hover:bg-primary-hover text-on-primary font-semibold uppercase text-[11px] cursor-pointer disabled:opacity-60 shrink-0"
                          >
                            Konfirmasi Tolak
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* Sub Orders */}
                <div className="divide-y divide-outline">
                  {order.subOrders.map((sub) => {
                    const draft = trackingDrafts[sub.id] ?? {
                      number: sub.trackingNumber || "",
                      url: sub.trackingUrl || "",
                    };
                    return (
                      <div
                        key={sub.id}
                        className="py-3 first:pt-0 last:pb-0 flex flex-col gap-2.5 text-xs"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <div className="flex flex-col gap-0.5">
                            <span className="text-on-surface font-semibold">
                              Seller {sub.sellerLabel} • {formatRupiah(sub.subtotal)}
                            </span>
                            <span className="text-on-surface-muted flex flex-wrap items-center gap-1.5">
                              {sub.isSelfPickup && (
                                <span className="px-1.5 py-0.5 rounded-sm bg-emerald-500/15 border border-emerald-500/40 text-emerald-400 text-[10px] font-semibold uppercase">
                                  Self-Pickup
                                </span>
                              )}
                              <span>{sub.courier}</span>
                              {sub.trackingNumber && (
                                <span>
                                  • Resi: <strong className="font-mono text-on-surface">{sub.trackingNumber}</strong>
                                </span>
                              )}
                              {sub.trackingUrl && (
                                <a
                                  href={sub.trackingUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-secondary hover:underline inline-flex items-center gap-0.5"
                                >
                                  Track <ExternalLink className="w-3 h-3" />
                                </a>
                              )}
                              <span>
                                • Status:{" "}
                                <strong className="uppercase text-on-surface">
                                  {sub.fulfillmentStatus.replace(/_/g, " ")}
                                </strong>
                              </span>
                            </span>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            {sub.isSelfPickup && order.paymentStatus === "paid" && sub.fulfillmentStatus !== "completed" && (
                              <Link
                                href={`/admin/pickup?code=${encodeURIComponent(order.orderNumber)}`}
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded bg-emerald-600/20 border border-emerald-500/40 text-emerald-400 hover:bg-emerald-600/30 font-semibold uppercase text-[10px]"
                              >
                                <ScanLine className="w-3 h-3" />
                                Proses Pickup
                              </Link>
                            )}
                            {order.paymentStatus === "paid" &&
                              sub.fulfillmentStatus !== "completed" &&
                              sub.fulfillmentStatus !== "cancelled" && (
                                <button
                                  type="button"
                                  disabled={busyKey === `complete-${sub.id}`}
                                  onClick={() => handleMarkCompleted(order, sub)}
                                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded bg-emerald-600/15 border border-emerald-500/40 text-emerald-300 hover:bg-emerald-600/25 font-semibold uppercase text-[10px] cursor-pointer disabled:opacity-60"
                                >
                                  <CheckCircle2 className="w-3 h-3" />
                                  Tandai Selesai
                                </button>
                              )}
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

                        {/* Courier Tracking Input (only for non-self-pickup paid orders) */}
                        {!sub.isSelfPickup &&
                          order.paymentStatus === "paid" &&
                          sub.fulfillmentStatus !== "completed" && (
                            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 pt-1">
                              <input
                                type="text"
                                value={draft.number}
                                onChange={(e) =>
                                  setTrackingDrafts((prev) => ({
                                    ...prev,
                                    [sub.id]: { ...draft, number: e.target.value },
                                  }))
                                }
                                placeholder="No. Resi kurir..."
                                className="sm:col-span-4 rounded bg-surface-deep border border-outline focus:border-secondary focus:ring-0 text-xs text-on-surface px-2.5 py-1.5 font-mono"
                              />
                              <input
                                type="url"
                                value={draft.url}
                                onChange={(e) =>
                                  setTrackingDrafts((prev) => ({
                                    ...prev,
                                    [sub.id]: { ...draft, url: e.target.value },
                                  }))
                                }
                                placeholder="Link tracking kurir (opsional, https://...)"
                                className="sm:col-span-5 rounded bg-surface-deep border border-outline focus:border-secondary focus:ring-0 text-xs text-on-surface px-2.5 py-1.5"
                              />
                              <button
                                type="button"
                                disabled={busyKey === `ship-${sub.id}`}
                                onClick={() => handleSaveTracking(order, sub)}
                                className="sm:col-span-3 inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded bg-secondary hover:bg-secondary/90 text-on-secondary font-semibold uppercase text-[10px] cursor-pointer disabled:opacity-60"
                              >
                                <Truck className="w-3 h-3" />
                                {sub.trackingNumber ? "Update Resi" : "Kirim & Resi"}
                              </button>
                            </div>
                          )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
        <Pagination
          currentPage={Math.min(
            currentPage,
            Math.max(1, Math.ceil(filtered.length / pageSize))
          )}
          totalItems={filtered.length}
          pageSize={pageSize}
          onPageChange={setCurrentPage}
          onPageSizeChange={setPageSize}
          className="pt-2"
        />
      </AdminShell>

      {/* Compact Order Quick-View Modal */}
      {quickOrder && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="quick-order-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs"
          onClick={(e) => {
            if (e.target === e.currentTarget) setQuickOrder(null);
          }}
        >
          <div className="w-full max-w-lg rounded-lg bg-surface-container border border-outline-strong shadow-2xl overflow-hidden flex flex-col max-h-[88vh]">
            <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-outline">
              <div className="flex flex-wrap items-center gap-2 min-w-0">
                <h2
                  id="quick-order-title"
                  className="font-mono text-base font-bold text-on-surface"
                >
                  #{quickOrder.orderNumber}
                </h2>
                <span
                  className={cn(
                    "px-2 py-0.5 rounded-sm text-[10px] font-bold uppercase",
                    quickOrder.paymentStatus === "paid" && "bg-emerald-500/20 text-emerald-300",
                    quickOrder.paymentStatus === "pending" && "bg-amber-500/20 text-amber-300",
                    (quickOrder.paymentStatus === "expired" ||
                      quickOrder.paymentStatus === "failed") &&
                      "bg-primary/20 text-primary"
                  )}
                >
                  {quickOrder.paymentStatus}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setQuickOrder(null)}
                aria-label="Tutup detail order"
                className="p-1.5 rounded border border-outline hover:border-outline-strong text-on-surface-muted hover:text-on-surface cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 flex flex-col gap-5 overflow-y-auto">
              {/* Recipient & Address */}
              <div className="rounded-md bg-surface-deep border border-outline p-4 flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-primary">
                    <MapPin className="w-3.5 h-3.5" />
                    Penerima &amp; Alamat Lengkap
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      const label = [
                        `Penerima: ${quickOrder.buyerName}`,
                        `Telp/WA: ${quickOrder.buyerWhatsapp}`,
                        `Alamat: ${quickOrder.buyerAddress}`,
                        `${quickOrder.buyerCity}${quickOrder.buyerPostalCode ? ` ${quickOrder.buyerPostalCode}` : ""}`,
                      ].join("\n");
                      navigator.clipboard?.writeText(label).catch(() => {});
                      setCopiedAddr(true);
                      setTimeout(() => setCopiedAddr(false), 1800);
                    }}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded border border-outline-strong hover:border-secondary text-[10px] font-semibold uppercase text-on-surface cursor-pointer"
                  >
                    {copiedAddr ? (
                      <Check className="w-3 h-3 text-emerald-400" />
                    ) : (
                      <Copy className="w-3 h-3" />
                    )}
                    {copiedAddr ? "Copied" : "Copy Alamat"}
                  </button>
                </div>
                <div className="text-sm font-semibold text-on-surface">
                  {quickOrder.buyerName}
                </div>
                <div className="text-xs text-on-surface-muted tabular-nums flex flex-wrap items-center gap-2">
                  <span>{quickOrder.buyerWhatsapp}</span>
                  {quickOrder.buyerWhatsapp && quickOrder.buyerWhatsapp !== "—" && (
                    <a
                      href={`https://wa.me/${quickOrder.buyerWhatsapp.replace(/\D/g, "")}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-emerald-400 hover:underline font-semibold"
                    >
                      Chat WA →
                    </a>
                  )}
                  {quickOrder.buyerEmail && <span>• {quickOrder.buyerEmail}</span>}
                </div>
                <p className="text-xs text-on-surface leading-5">
                  {quickOrder.buyerAddress}
                  <br />
                  {quickOrder.buyerCity}
                  {quickOrder.buyerPostalCode ? ` • ${quickOrder.buyerPostalCode}` : ""}
                </p>
              </div>

              {/* Purchased Products */}
              <div className="flex flex-col gap-2.5">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-on-surface-muted">
                  <Package className="w-3.5 h-3.5 text-primary" />
                  Produk Dibeli ({quickItems.length})
                </span>
                {quickLoading ? (
                  <div className="py-6 flex items-center justify-center gap-2 text-xs text-on-surface-muted">
                    <Loader2 className="w-4 h-4 animate-spin text-primary" />
                    Memuat item pesanan...
                  </div>
                ) : quickItems.length === 0 ? (
                  <p className="text-xs text-on-surface-muted py-3">
                    Tidak ada detail item ditemukan.
                  </p>
                ) : (
                  <div className="divide-y divide-outline rounded-md bg-surface-deep border border-outline px-3">
                    {quickItems.map((item) => (
                      <div key={item.id} className="py-3 flex items-center gap-3">
                        <div className="relative w-12 h-12 rounded bg-surface border border-outline overflow-hidden shrink-0">
                          <Image
                            src={item.image}
                            alt={item.name}
                            fill
                            sizes="48px"
                            unoptimized
                            className="object-cover"
                          />
                        </div>
                        <div className="flex-1 min-w-0 text-xs">
                          <p className="font-semibold text-on-surface truncate">
                            {item.name}
                          </p>
                          <p className="text-on-surface-muted truncate">
                            {item.notes ? `${item.notes} • ` : ""}Qty {item.qty}
                          </p>
                          <p className="text-[11px] text-emerald-400/90 truncate">
                            {item.isSelfPickup ? "Self-Pickup (Office TW)" : item.courier}
                          </p>
                        </div>
                        <div className="text-xs font-semibold text-on-surface tabular-nums shrink-0">
                          {formatRupiah(item.unitPrice * item.qty)}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
                <div className="flex items-center justify-between pt-2 border-t border-outline text-xs">
                  <span className="font-semibold uppercase tracking-wider text-on-surface-muted">
                    Total Order
                  </span>
                  <span className="font-headline text-base text-primary tabular-nums">
                    {formatRupiah(quickOrder.totalAmount)}
                  </span>
                </div>
              </div>
            </div>

            <div className="px-5 py-3.5 border-t border-outline bg-surface-deep flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => handlePrintLabel(quickOrder)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded border border-outline-strong hover:border-secondary text-xs font-semibold uppercase text-on-surface cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                Print Label A6
              </button>
              {quickOrder.subOrders.some((s) => s.isSelfPickup) &&
                quickOrder.paymentStatus === "paid" && (
                  <Link
                    href={`/admin/pickup?code=${encodeURIComponent(quickOrder.orderNumber)}`}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded bg-emerald-600/20 border border-emerald-500/40 text-emerald-400 hover:bg-emerald-600/30 text-xs font-semibold uppercase"
                  >
                    <ScanLine className="w-3.5 h-3.5" />
                    Proses Pickup
                  </Link>
                )}
              <Link
                href={`/orders/status/${encodeURIComponent(quickOrder.orderNumber)}`}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded border border-outline-strong hover:border-secondary text-xs font-semibold uppercase text-on-surface"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                Buka Receipt Lengkap
              </Link>
            </div>
          </div>
        </div>
      )}

      <Footer />
    </div>
  );
}

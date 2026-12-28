"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  AlertTriangle,
  ArrowLeft,
  CalendarCheck,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Loader2,
  Package,
  Truck,
  Upload,
  XCircle,
} from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { useAuth } from "@/components/auth/auth-context";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { uploadUserImage } from "@/lib/supabase/storage";
import { cn, formatRupiah } from "@/lib/utils";
import type {
  Order,
  OrderItem,
  PaymentSettings,
  Product,
  RentalBooking,
  SubOrder,
} from "@/types/database";

interface OrderReceiptClientProps {
  orderNumber: string;
  paymentMethod?: string;
  submitted?: boolean;
}

interface LiveOrderItemCard {
  id: string;
  badge: string;
  badgeClass: string;
  meta: string;
  title: string;
  sub: string;
  price: number;
  status: string;
  image: string;
}

interface LiveRentalCard {
  id: string;
  badge: string;
  badgeClass: string;
  date: string;
  title: string;
  sub: string;
  price: number;
  status: string;
  image: string;
}

interface LiveReceiptData {
  orderId: string;
  buyerId: string;
  subOrderIds: string[];
  orderNumber: string;
  createdAt: string;
  paymentStatus: string;
  paymentMethod: string;
  paymentRef: string | null;
  rejectionReason: string | null;
  shipments: {
    id: string;
    courier: string;
    isSelfPickup: boolean;
    fulfillmentStatus: string;
    trackingNumber: string | null;
    trackingUrl: string | null;
  }[];
  subtotal: number;
  shippingTotal: number;
  depositTotal: number;
  totalAmount: number;
  buyerName: string;
  buyerWhatsapp: string;
  buyerCity: string;
  buyerAddress: string;
  items: LiveOrderItemCard[];
  rentals: LiveRentalCard[];
}

const METHOD_LABELS: Record<string, string> = {
  qris: "QRIS Instant",
  va: "Virtual Account",
  ewallet: "GoPay / OVO E-Wallet",
};

const PAYMENT_STATUS_LABEL: Record<string, { label: string; className: string }> = {
  paid: { label: "PAID • VERIFIED", className: "bg-secondary text-on-secondary" },
  pending: {
    label: "WAITING PAYMENT",
    className: "bg-amber-500/20 border border-amber-500/40 text-amber-300",
  },
  expired: {
    label: "EXPIRED",
    className: "bg-primary/15 border border-primary/40 text-primary",
  },
  failed: {
    label: "FAILED",
    className: "bg-primary/15 border border-primary/40 text-primary",
  },
};

export function OrderReceiptClient({
  orderNumber,
  paymentMethod,
  submitted = false,
}: OrderReceiptClientProps) {
  const { user } = useAuth();
  const [copied, setCopied] = useState(false);
  const [copiedBankId, setCopiedBankId] = useState<string | null>(null);
  const [paymentSettings, setPaymentSettings] = useState<PaymentSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [liveData, setLiveData] = useState<LiveReceiptData | null>(null);
  const [disputeOpen, setDisputeOpen] = useState(false);
  const [disputeReason, setDisputeReason] = useState("");
  const [actionBusy, setActionBusy] = useState(false);
  const [actionMsg, setActionMsg] = useState<string | null>(null);
  const [actionErr, setActionErr] = useState<string | null>(null);
  const [reuploadingProof, setReuploadingProof] = useState(false);

  useEffect(() => {
    if (!isSupabaseConfigured()) return;
    const supabase = createClient();
    supabase
      .from("payment_settings")
      .select("*")
      .eq("id", "global")
      .maybeSingle()
      .then(({ data }) => {
        if (data) setPaymentSettings(data as PaymentSettings);
      });
  }, []);

  useEffect(() => {
    const cleanRef = orderNumber.replace(/^#/, "");
    if (!isSupabaseConfigured()) {
      setLoading(false);
      return;
    }

    const loadOrder = async () => {
      try {
        const supabase = createClient();
        const { data: orderRaw } = await supabase
          .from("orders")
          .select("*")
          .eq("order_number", cleanRef)
          .maybeSingle();

        if (!orderRaw) {
          setLoading(false);
          return;
        }

        const order = orderRaw as Order;
        const { data: subRaw } = await supabase
          .from("sub_orders")
          .select("*")
          .eq("order_id", order.id);
        const subOrders = (subRaw ?? []) as SubOrder[];
        const subIds = subOrders.map((s) => s.id);
        const subMap = new Map(subOrders.map((s) => [s.id, s]));

        const [itemsRes, bookingsRes] = await Promise.all([
          subIds.length > 0
            ? supabase.from("order_items").select("*").in("sub_order_id", subIds)
            : Promise.resolve({ data: [] }),
          subIds.length > 0
            ? supabase.from("rental_bookings").select("*").in("sub_order_id", subIds)
            : Promise.resolve({ data: [] }),
        ]);

        const orderItems = (itemsRes.data ?? []) as OrderItem[];
        const rentalBookings = (bookingsRes.data ?? []) as RentalBooking[];

        const prodIds = Array.from(
          new Set([
            ...orderItems.map((i) => i.product_id),
            ...rentalBookings.map((r) => r.product_id),
          ])
        );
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

        const sellerIds = Array.from(new Set(subOrders.map((s) => s.seller_id)));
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

        const rentalSubIds = new Set(rentalBookings.map((b) => b.sub_order_id).filter(Boolean));
        const itemCards: LiveOrderItemCard[] = orderItems
          .filter((i) => !rentalSubIds.has(i.sub_order_id))
          .map((i) => {
            const prod = prodMap.get(i.product_id);
            const sub = subMap.get(i.sub_order_id);
            const sellerLabel = sub ? sellerMap.get(sub.seller_id) || "Seller" : "TW";
            const isOfficial = prod?.listing_type === "official_merch";
            return {
              id: i.id,
              badge: isOfficial ? "OFFICIAL TW" : "MEMBER SPAREPART",
              badgeClass: isOfficial
                ? "bg-secondary text-on-secondary"
                : "bg-tertiary text-on-tertiary border border-outline-strong",
              meta: `${i.custom_notes ? `${i.custom_notes} • ` : ""}Qty ${i.quantity}`,
              title: prod?.name || "Marketplace Item",
              sub: `Seller: ${sellerLabel} • ${sub?.courier || "Courier"}${
                sub?.tracking_number ? ` • Resi: ${sub.tracking_number}` : ""
              }`,
              price: i.unit_price * i.quantity,
              status: (sub?.fulfillment_status || "waiting_payment").replace(/_/g, " "),
              image: prod?.images?.[0] || "/images/orders/image_1.png",
            };
          });

        const rentalCards: LiveRentalCard[] = rentalBookings.map((b) => {
          const prod = prodMap.get(b.product_id);
          return {
            id: b.id,
            badge: `RENTAL #${b.id.slice(0, 6).toUpperCase()}`,
            badgeClass: "bg-surface border border-primary text-on-surface",
            date: `${b.start_date} → ${b.end_date} (${b.total_days} Days)`,
            title: prod?.name || "Streamer Gear Unit",
            sub: `${formatRupiah(b.daily_rate)}/day • Refundable Deposit ${formatRupiah(
              b.deposit_amount
            )}`,
            price: b.daily_rate * b.total_days,
            status: b.rental_status.replace(/_/g, " "),
            image: prod?.images?.[0] || "/images/orders/image_3.png",
          };
        });

        const addr = order.shipping_address || {};
        setLiveData({
          orderId: order.id,
          buyerId: order.buyer_id,
          subOrderIds: subIds,
          orderNumber: order.order_number,
          createdAt: new Date(order.created_at).toLocaleString("id-ID", {
            day: "2-digit",
            month: "short",
            year: "numeric",
            hour: "2-digit",
            minute: "2-digit",
          }),
          paymentStatus: order.payment_status,
          paymentMethod: order.payment_method || paymentMethod || "qris",
          paymentRef: order.payment_ref || null,
          rejectionReason: order.rejection_reason || null,
          shipments: subOrders.map((s) => ({
            id: s.id,
            courier: s.courier || "Courier",
            isSelfPickup: /self[- ]?pickup|pickup at tw/i.test(s.courier || ""),
            fulfillmentStatus: s.fulfillment_status,
            trackingNumber: s.tracking_number,
            trackingUrl: s.tracking_url || null,
          })),
          subtotal: order.subtotal,
          shippingTotal: order.shipping_total,
          depositTotal: order.deposit_total,
          totalAmount: order.total_amount,
          buyerName: addr.full_name || "Pilot",
          buyerWhatsapp: addr.whatsapp || "—",
          buyerCity: addr.city || "Indonesia",
          buyerAddress: addr.address || "—",
          items: itemCards,
          rentals: rentalCards,
        });
      } finally {
        setLoading(false);
      }
    };

    loadOrder();
  }, [orderNumber, paymentMethod]);

  const isLive = Boolean(liveData);
  const displayRef = `#${(liveData?.orderNumber ?? orderNumber).replace(/^#/, "")}`;
  const methodKey = (liveData?.paymentMethod ?? paymentMethod ?? "va").toLowerCase();
  const methodLabel = METHOD_LABELS[methodKey] || methodKey.toUpperCase();
  const proofImageUrl =
    liveData?.paymentRef && /^https?:\/\//i.test(liveData.paymentRef)
      ? liveData.paymentRef
      : null;
  const showSubmittedNotice =
    Boolean(submitted || proofImageUrl) &&
    (liveData?.paymentStatus ?? "pending") === "pending";
  const statusInfo = showSubmittedNotice
    ? {
        label: "MENUNGGU VALIDASI",
        className: "bg-emerald-500/20 border border-emerald-500/40 text-emerald-300",
      }
    : PAYMENT_STATUS_LABEL[liveData?.paymentStatus ?? "paid"] ??
      PAYMENT_STATUS_LABEL.pending;
  const items = liveData ? liveData.items : [];
  const bookings = liveData ? liveData.rentals : [];
  const subtotal = liveData ? liveData.subtotal : 0;
  const shippingTotal = liveData ? liveData.shippingTotal : 0;
  const depositTotal = liveData ? liveData.depositTotal : 0;
  const grandTotal = liveData ? liveData.totalAmount : 0;

  const handleCopy = () => {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(displayRef).catch(() => {});
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (loading) {
    return (
      <div className="max-w-7xl w-full mx-auto px-4 lg:px-6 py-20 flex items-center justify-center gap-2 text-sm text-on-surface-muted">
        <Loader2 className="w-5 h-5 animate-spin text-primary" />
        Memuat detail invoice {displayRef}...
      </div>
    );
  }

  if (!liveData) {
    return (
      <div className="max-w-3xl w-full mx-auto px-4 lg:px-6 py-20 flex flex-col items-center text-center gap-4">
        <div className="rounded-lg bg-surface-container border border-outline p-8 w-full flex flex-col items-center gap-3">
          <span className="px-2.5 py-1 rounded-sm bg-surface border border-outline text-[11px] font-semibold uppercase tracking-wider text-on-surface-muted">
            Invoice Tidak Ditemukan
          </span>
          <h1 className="font-headline text-headline-lg-mobile lg:text-headline-lg uppercase text-on-surface">
            ORDER {displayRef}
          </h1>
          <p className="font-body text-body-md text-on-surface-muted max-w-md">
            Data transaksi untuk nomor order ini tidak ditemukan di database atau Anda belum memiliki akses untuk melihatnya.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 mt-2">
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded bg-primary hover:bg-primary-hover text-on-primary font-label text-label-md uppercase tracking-wider transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Kembali ke Dashboard</span>
            </Link>
            <Link
              href="/shop"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded border border-outline-strong hover:border-secondary bg-surface text-on-surface font-label text-label-md uppercase tracking-wider transition-colors"
            >
              <span>Ke Shop</span>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl w-full mx-auto px-4 lg:px-6 py-8 lg:py-16 flex flex-col gap-8">
      {/* Header */}
      <div className="flex flex-col gap-4 border-b border-outline pb-6">
        <Link
          href="/dashboard"
          className="inline-flex items-center gap-1.5 text-on-surface-muted hover:text-on-surface font-label text-label-md uppercase tracking-wider w-fit transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Member &amp; Buyer Hub</span>
        </Link>

        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="flex flex-col gap-1">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={cn(
                  "px-2 py-1 rounded-sm font-label text-label-sm uppercase tracking-wider",
                  statusInfo.className
                )}
              >
                {statusInfo.label}
              </span>
              <span className="px-2 py-0.5 rounded-sm bg-surface-container border border-outline text-[10px] font-semibold uppercase tracking-wider text-on-surface-muted">
                {isLive ? "Supabase Live" : "Menunggu Data"}
              </span>
              <span className="font-label text-label-md uppercase text-on-surface-muted tabular-nums">
                {liveData ? `${liveData.createdAt} WIB` : "—"}
              </span>
            </div>
            <h1 className="font-headline text-headline-lg-mobile lg:text-headline-lg uppercase text-on-surface mt-1">
              ORDER &amp; BOOKING RECEIPT
            </h1>
            <p className="font-body text-body-md text-on-surface-muted tabular-nums">
              Reference ID: {displayRef} • Payment via {methodLabel}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 min-h-[40px] rounded border border-outline-strong hover:border-secondary bg-surface-container text-on-surface font-label text-label-md uppercase tracking-wider transition-colors cursor-pointer"
            >
              {copied ? (
                <Check className="w-4 h-4 text-primary" />
              ) : (
                <Copy className="w-4 h-4" />
              )}
              <span>{copied ? `Copied ${displayRef}` : "Copy Ref ID"}</span>
            </button>
            <Link
              href="/dashboard"
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 min-h-[40px] rounded bg-primary hover:bg-primary-hover text-on-primary font-label text-label-md uppercase tracking-wider transition-colors"
            >
              <Truck className="w-4 h-4" />
              <span>Track Order</span>
            </Link>
          </div>
        </div>
      </div>

      {/* Rejection Banner + Re-upload Proof */}
      {liveData?.paymentStatus === "failed" && (
        <section className="rounded-lg bg-primary/15 border border-primary/50 p-5 flex flex-col gap-4">
          <div className="flex items-start gap-3">
            <XCircle className="w-6 h-6 text-primary shrink-0 mt-0.5" />
            <div className="flex flex-col gap-1">
              <h2 className="font-headline text-headline-sm text-on-surface">
                Pembayaran Ditolak oleh Admin
              </h2>
              <p className="text-sm text-on-surface-muted">
                {liveData.rejectionReason ||
                  "Bukti transaksi tidak valid atau nominal tidak sesuai. Silakan unggah ulang bukti transaksi yang benar di bawah."}
              </p>
            </div>
          </div>

          {user?.id === liveData.buyerId && (
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <label
                className={cn(
                  "inline-flex items-center gap-2 px-4 py-2.5 rounded bg-primary hover:bg-primary-hover text-on-primary text-xs font-semibold uppercase tracking-wider cursor-pointer transition-colors",
                  reuploadingProof && "opacity-60 pointer-events-none"
                )}
              >
                {reuploadingProof ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Upload className="w-4 h-4" />
                )}
                {reuploadingProof
                  ? "Mengunggah Ulang Bukti..."
                  : "Upload Ulang Bukti Transaksi"}
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  disabled={reuploadingProof}
                  className="sr-only"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    e.target.value = "";
                    if (!file || !user || !liveData) return;

                    setReuploadingProof(true);
                    setActionErr(null);
                    setActionMsg(null);
                    try {
                      const { publicUrl } = await uploadUserImage(
                        "payment-proofs",
                        user.id,
                        file,
                        { maxWidth: 1280, maxHeight: 1280, quality: 0.88 }
                      );

                      const res = await fetch("/api/orders/reupload-proof", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({
                          orderId: liveData.orderId,
                          paymentProofUrl: publicUrl,
                        }),
                      });
                      const json = await res.json();
                      if (!res.ok) {
                        setActionErr(
                          json.error || "Gagal mengunggah ulang bukti transaksi."
                        );
                        return;
                      }

                      setLiveData((prev) =>
                        prev
                          ? {
                              ...prev,
                              paymentStatus: "pending",
                              paymentRef: publicUrl,
                              rejectionReason: null,
                            }
                          : prev
                      );
                      setActionMsg(
                        "Bukti transaksi baru berhasil dikirim! Menunggu validasi ulang oleh admin."
                      );
                    } catch (err) {
                      setActionErr(
                        err instanceof Error
                          ? err.message
                          : "Gagal mengunggah ulang bukti transaksi."
                      );
                    } finally {
                      setReuploadingProof(false);
                    }
                  }}
                />
              </label>
              <span className="text-[11px] text-on-surface-muted">
                PNG, JPG, atau WebP. Order akan otomatis kembali ke status Menunggu Validasi.
              </span>
            </div>
          )}

          {actionErr && (
            <p className="text-xs text-primary font-medium">{actionErr}</p>
          )}
        </section>
      )}

      {/* Track Order Stepper */}
      {liveData && (() => {
        const allSelfPickup =
          liveData.shipments.length > 0 &&
          liveData.shipments.every((s) => s.isSelfPickup);
        const statuses = liveData.shipments.map((s) => s.fulfillmentStatus);
        const isRejected =
          liveData.paymentStatus === "failed" ||
          liveData.paymentStatus === "expired";
        const isPaid = liveData.paymentStatus === "paid";
        const isShipped = statuses.some(
          (st) => st === "shipped" || st === "delivered" || st === "completed"
        );
        const isCompleted =
          statuses.length > 0 && statuses.every((st) => st === "completed");

        const activeStep = isRejected
          ? 1
          : !isPaid
            ? 1
            : isCompleted
              ? 4
              : isShipped
                ? 3
                : 2;

        const steps = [
          { label: "Transaksi Dibuat", desc: liveData.createdAt },
          {
            label: isRejected
              ? "Pembayaran Ditolak"
              : isPaid
                ? "Pembayaran Disetujui"
                : "Menunggu Validasi Admin",
            desc: isRejected
              ? "Ditolak"
              : isPaid
                ? "Terverifikasi Lunas"
                : proofImageUrl
                  ? "Bukti terunggah"
                  : "Menunggu bukti",
          },
          {
            label: "Diproses",
            desc: allSelfPickup ? "Disiapkan di Office TW" : "Pengemasan pesanan",
          },
          {
            label: allSelfPickup ? "Siap Diambil (Self-Pickup)" : "Dikirim ke Pembeli",
            desc: allSelfPickup
              ? "Tunjukkan QR Code"
              : liveData.shipments.find((s) => s.trackingNumber)?.trackingNumber ||
                "Menunggu resi kurir",
          },
          {
            label: "Selesai",
            desc: allSelfPickup ? "Sudah diambil" : "Pesanan diterima",
          },
        ];

        return (
          <section className="rounded-lg bg-surface-container border border-outline p-5 flex flex-col gap-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-headline text-headline-sm uppercase text-on-surface flex items-center gap-2">
                <Truck className="w-4 h-4 text-primary" />
                Track Order
              </h2>
              <span className="text-[11px] font-semibold uppercase tracking-wider text-on-surface-muted">
                {allSelfPickup ? "Metode Self-Pickup" : "Pengiriman Kurir"}
              </span>
            </div>

            <ol className="grid grid-cols-1 sm:grid-cols-5 gap-3">
              {steps.map((step, idx) => {
                const done = !isRejected && idx < activeStep;
                const current = idx === activeStep;
                const errorStep = isRejected && idx === 1;
                return (
                  <li
                    key={step.label}
                    className={cn(
                      "rounded-md p-3 border flex flex-col gap-1 text-xs",
                      errorStep
                        ? "bg-primary/15 border-primary/60 text-primary"
                        : current
                          ? "bg-emerald-500/10 border-emerald-500/50 text-on-surface"
                          : done
                            ? "bg-surface-deep border-emerald-500/30 text-on-surface"
                            : "bg-surface-deep border-outline text-on-surface-muted"
                    )}
                  >
                    <span className="text-[10px] font-bold uppercase tracking-wider opacity-80">
                      Step {idx + 1}
                    </span>
                    <span className="font-semibold leading-snug">{step.label}</span>
                    <span className="text-[11px] opacity-80 truncate">{step.desc}</span>
                  </li>
                );
              })}
            </ol>

            {/* Courier tracking details if any */}
            {liveData.shipments.some((s) => s.trackingNumber || s.trackingUrl) && (
              <div className="border-t border-outline pt-3 flex flex-col gap-2">
                {liveData.shipments
                  .filter((s) => s.trackingNumber || s.trackingUrl)
                  .map((s) => (
                    <div
                      key={s.id}
                      className="flex flex-wrap items-center justify-between gap-2 text-xs bg-surface-deep border border-outline rounded px-3 py-2"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-on-surface-muted">{s.courier}:</span>
                        <span className="font-mono font-semibold text-on-surface">
                          {s.trackingNumber || "Resi tersedia"}
                        </span>
                      </div>
                      {s.trackingUrl && (
                        <a
                          href={s.trackingUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-secondary text-on-secondary font-semibold uppercase text-[10px]"
                        >
                          Lacak Paket Kurir
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>
                  ))}
              </div>
            )}
          </section>
        );
      })()}

      {/* Confirmation Banner & Proof of Transaction */}
      {showSubmittedNotice && (
        <section className="rounded-lg bg-emerald-500/10 border border-emerald-500/40 p-6 flex flex-col gap-5">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="w-6 h-6 text-emerald-400 shrink-0 mt-0.5" />
            <div className="flex flex-col gap-1">
              <h2 className="font-headline text-headline-sm text-on-surface">
                Terima Kasih {liveData ? liveData.buyerName : "Pilot"}, Pembayaran Sedang Diproses dan akan divalidasi oleh admin secepatnya.
              </h2>
              <p className="text-xs text-on-surface-muted">
                Nomor Order <span className="font-semibold text-on-surface tabular-nums">{displayRef}</span> • Total{" "}
                <span className="font-semibold text-on-surface tabular-nums">{formatRupiah(grandTotal)}</span>
              </p>
            </div>
          </div>

          {proofImageUrl && (
            <div className="flex flex-col gap-2.5 border-t border-emerald-500/25 pt-4">
              <span className="font-label text-label-sm uppercase tracking-wider text-emerald-300">
                Bukti Transaksi
              </span>
              <a
                href={proofImageUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="relative block w-full max-w-sm aspect-[4/3] rounded-md overflow-hidden border border-outline-strong bg-surface-deep hover:border-emerald-400 transition-colors"
              >
                <Image
                  src={proofImageUrl}
                  alt={`Bukti transaksi ${displayRef}`}
                  fill
                  sizes="384px"
                  unoptimized
                  className="object-contain"
                />
              </a>
              <span className="text-[11px] text-on-surface-muted">
                Klik gambar untuk melihat ukuran penuh.
              </span>
            </div>
          )}
        </section>
      )}

      {/* Main Content */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-8 flex flex-col gap-6">
          {/* Buyer Info */}
          <section className="bg-surface-container border border-outline rounded-lg p-6 grid grid-cols-1 sm:grid-cols-3 gap-6">
            <div className="flex flex-col gap-1">
              <span className="font-label text-label-sm uppercase text-on-surface-muted">
                Buyer / Pilot
              </span>
              <span className="text-sm font-semibold text-on-surface">
                {liveData ? liveData.buyerName : "Rama Pratama"}
              </span>
              <span className="text-xs text-on-surface-muted tabular-nums">
                {liveData ? liveData.buyerWhatsapp : "0812-3456-7890"}
              </span>
            </div>
            <div className="flex flex-col gap-1 sm:col-span-2">
              <span className="font-label text-label-sm uppercase text-on-surface-muted">
                Shipping / Delivery Address
              </span>
              <span className="text-sm text-on-surface">
                {liveData
                  ? `${liveData.buyerAddress} • ${liveData.buyerCity}`
                  : "Jl. Kemang Raya No. 42, Jakarta Selatan"}
              </span>
            </div>
          </section>

          {/* Payment Instructions (for pending live orders) */}
          {liveData?.paymentStatus === "pending" && paymentSettings && (
            <section className="bg-surface-container border border-primary/60 rounded-lg p-6 flex flex-col gap-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-headline text-headline-sm uppercase text-on-surface">
                  Instruksi Pembayaran ({methodKey === "qris" ? "QRIS" : "Transfer Manual"})
                </h2>
                <span className="font-title text-base font-semibold text-primary tabular-nums">
                  {formatRupiah(grandTotal)}
                </span>
              </div>

              {methodKey === "qris" && paymentSettings.qris_enabled ? (
                <div className="flex flex-col sm:flex-row gap-5 items-center sm:items-start">
                  {paymentSettings.qris_image_url && (
                    <div className="relative w-48 h-48 rounded-md bg-white p-2 border border-outline-strong shrink-0 overflow-hidden">
                      <Image
                        src={paymentSettings.qris_image_url}
                        alt={paymentSettings.qris_label || "QRIS"}
                        fill
                        sizes="192px"
                        unoptimized={paymentSettings.qris_image_url.startsWith("http")}
                        className="object-contain"
                      />
                    </div>
                  )}
                  <div className="flex flex-col gap-2 text-sm text-on-surface-muted">
                    <span className="font-semibold text-on-surface">
                      {paymentSettings.qris_label}
                    </span>
                    <p className="leading-6">{paymentSettings.qris_instructions}</p>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col gap-3">
                  {paymentSettings.manual_transfer_accounts?.length > 0 && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {paymentSettings.manual_transfer_accounts.map((acc) => (
                        <div
                          key={acc.id}
                          className="p-3.5 rounded bg-surface-deep border border-outline flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-semibold uppercase text-primary">
                              {acc.bank}
                            </div>
                            <div className="text-base font-semibold text-on-surface tabular-nums">
                              {acc.account_number}
                            </div>
                            <div className="text-xs text-on-surface-muted">
                              a.n. {acc.account_holder}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard
                                ?.writeText(acc.account_number)
                                .catch(() => {});
                              setCopiedBankId(acc.id);
                              setTimeout(() => setCopiedBankId(null), 1800);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-outline-strong hover:border-secondary text-[11px] font-semibold uppercase text-on-surface cursor-pointer shrink-0"
                          >
                            {copiedBankId === acc.id ? (
                              <Check className="w-3.5 h-3.5 text-emerald-400" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                            {copiedBankId === acc.id ? "Copied" : "Copy"}
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                  <p className="text-sm text-on-surface-muted leading-6">
                    {paymentSettings.manual_transfer_instructions}
                  </p>
                </div>
              )}

              {paymentSettings.confirmation_whatsapp && (
                <a
                  href={`https://wa.me/${paymentSettings.confirmation_whatsapp.replace(/\D/g, "")}?text=${encodeURIComponent(
                    `Halo Admin Throttle Warriors, saya ingin konfirmasi pembayaran untuk Order ${displayRef} sebesar ${formatRupiah(grandTotal)}.`
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold uppercase tracking-wider w-fit transition-colors"
                >
                  Konfirmasi Pembayaran via WhatsApp
                </a>
              )}
            </section>
          )}

          {/* Marketplace Items */}
          {items.length > 0 && (
            <section className="bg-surface-container border border-outline rounded-lg p-6 flex flex-col gap-4">
              <div className="flex items-center gap-2 border-b border-outline pb-3">
                <Package className="w-4 h-4 text-primary" />
                <h2 className="font-headline text-headline-sm uppercase text-on-surface">
                  Marketplace Items ({items.length})
                </h2>
              </div>

              <div className="divide-y divide-outline">
                {items.map((item) => (
                  <div key={item.id} className="py-4 first:pt-0 last:pb-0 flex gap-4">
                    <div className="relative w-20 h-20 rounded bg-surface-deep border border-outline overflow-hidden shrink-0">
                      <Image
                        src={item.image}
                        alt={item.title}
                        fill
                        sizes="80px"
                        unoptimized={item.image.startsWith("http")}
                        className="object-cover"
                      />
                    </div>
                    <div className="flex-1 min-w-0 flex flex-col gap-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={cn(
                            "px-1.5 py-0.5 rounded-sm text-[10px] font-bold uppercase",
                            item.badgeClass
                          )}
                        >
                          {item.badge}
                        </span>
                        <span className="text-xs text-on-surface-muted">{item.meta}</span>
                      </div>
                      <h3 className="text-sm font-semibold text-on-surface">{item.title}</h3>
                      <p className="text-xs text-on-surface-muted">{item.sub}</p>
                    </div>
                    <div className="text-right shrink-0 flex flex-col justify-between">
                      <span className="text-sm font-semibold text-on-surface tabular-nums">
                        {formatRupiah(item.price)}
                      </span>
                      <span className="text-[11px] uppercase font-semibold text-primary">
                        {item.status}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Rental Bookings */}
          {bookings.length > 0 && (
            <section className="bg-surface-container border border-outline rounded-lg p-6 flex flex-col gap-4">
              <div className="flex items-center gap-2 border-b border-outline pb-3">
                <CalendarCheck className="w-4 h-4 text-primary" />
                <h2 className="font-headline text-headline-sm uppercase text-on-surface">
                  Rental &amp; Bookings ({bookings.length})
                </h2>
              </div>

              <div className="divide-y divide-outline">
                {bookings.map((b) => (
                  <div key={b.id} className="py-4 first:pt-0 last:pb-0 flex gap-4">
                    <div className="relative w-20 h-20 rounded bg-surface-deep border border-outline overflow-hidden shrink-0">
                      <Image
                        src={b.image}
                        alt={b.title}
                        fill
                        sizes="80px"
                        unoptimized={b.image.startsWith("http")}
                        className="object-cover"
                      />
                    </div>
                    <div className="flex-1 min-w-0 flex flex-col gap-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={cn(
                            "px-1.5 py-0.5 rounded-sm text-[10px] font-bold uppercase",
                            b.badgeClass
                          )}
                        >
                          {b.badge}
                        </span>
                        <span className="text-xs text-on-surface-muted">{b.date}</span>
                      </div>
                      <h3 className="text-sm font-semibold text-on-surface">{b.title}</h3>
                      <p className="text-xs text-on-surface-muted">{b.sub}</p>
                    </div>
                    <div className="text-right shrink-0 flex flex-col justify-between">
                      <span className="text-sm font-semibold text-on-surface tabular-nums">
                        {formatRupiah(b.price)}
                      </span>
                      <span className="text-[11px] uppercase font-semibold text-green-400">
                        {b.status}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}
          {/* Buyer Actions: Pesanan Diterima / Ajukan Komplain */}
          {liveData && user?.id === liveData.buyerId && (
            <section className="bg-surface-container border border-outline rounded-lg p-5 flex flex-col gap-4">
              <h2 className="font-headline text-headline-sm uppercase text-on-surface">
                Konfirmasi &amp; Bantuan Pesanan
              </h2>
              {actionMsg && (
                <div className="rounded bg-success/15 border border-success/40 px-3 py-2 text-xs text-green-400">
                  {actionMsg}
                </div>
              )}
              {actionErr && (
                <div className="rounded bg-primary/15 border border-primary/40 px-3 py-2 text-xs text-primary">
                  {actionErr}
                </div>
              )}
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  disabled={actionBusy}
                  onClick={async () => {
                    if (liveData.subOrderIds.length === 0) return;
                    setActionBusy(true);
                    setActionErr(null);
                    const supabase = createClient();
                    const { error } = await supabase
                      .from("sub_orders")
                      .update({ fulfillment_status: "completed" })
                      .in("id", liveData.subOrderIds);
                    setActionBusy(false);
                    if (error) {
                      setActionErr(error.message);
                      return;
                    }
                    fetch("/api/notifications/event", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({
                        event: "buyer_completed_order",
                        orderId: liveData.orderId,
                      }),
                    }).catch(() => {});
                    setActionMsg("Terima kasih! Pesanan dikonfirmasi selesai.");
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded bg-success/20 border border-success/40 hover:bg-success/30 text-green-400 text-xs font-semibold uppercase tracking-wider cursor-pointer disabled:opacity-60"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  Pesanan Diterima
                </button>
                <button
                  type="button"
                  onClick={() => setDisputeOpen((prev) => !prev)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded border border-primary/60 text-primary hover:bg-primary hover:text-on-primary text-xs font-semibold uppercase tracking-wider cursor-pointer transition-colors"
                >
                  <AlertTriangle className="w-4 h-4" />
                  Ajukan Komplain
                </button>
              </div>

              {disputeOpen && (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!disputeReason.trim()) {
                      setActionErr("Tuliskan alasan komplain terlebih dahulu.");
                      return;
                    }
                    setActionBusy(true);
                    setActionErr(null);
                    const supabase = createClient();
                    const { error } = await supabase.from("order_disputes").insert({
                      order_id: liveData.orderId,
                      sub_order_id: liveData.subOrderIds[0] ?? null,
                      opened_by: user.id,
                      reason: disputeReason.trim(),
                      status: "open",
                    });
                    setActionBusy(false);
                    if (error) {
                      setActionErr(error.message);
                      return;
                    }
                    setDisputeReason("");
                    setDisputeOpen(false);
                    setActionMsg(
                      "Komplain berhasil dikirim. Tim Admin Throttle Warriors akan segera meninjau."
                    );
                  }}
                  className="flex flex-col gap-3 pt-2 border-t border-outline"
                >
                  <textarea
                    rows={3}
                    value={disputeReason}
                    onChange={(e) => setDisputeReason(e.target.value)}
                    placeholder="Jelaskan kendala barang (rusak / kurang / tidak sesuai deskripsi)..."
                    className="rounded bg-surface-deep border border-outline focus:border-secondary focus:ring-0 text-sm text-on-surface px-3 py-2"
                  />
                  <button
                    type="submit"
                    disabled={actionBusy}
                    className="px-4 py-2 rounded bg-primary hover:bg-primary-hover text-on-primary text-xs font-semibold uppercase tracking-wider cursor-pointer w-fit disabled:opacity-60"
                  >
                    Kirim Komplain
                  </button>
                </form>
              )}
            </section>
          )}
        </div>

        {/* Right Summary */}
        <aside className="lg:col-span-4 flex flex-col gap-6">
          <div className="bg-surface-container border border-outline rounded-lg p-6 flex flex-col gap-4">
            <h2 className="font-headline text-headline-sm uppercase text-on-surface">
              Payment Summary
            </h2>
            <div className="flex flex-col gap-2 text-sm">
              <div className="flex justify-between text-on-surface-muted">
                <span>Subtotal</span>
                <span className="tabular-nums text-on-surface">
                  {formatRupiah(subtotal)}
                </span>
              </div>
              <div className="flex justify-between text-on-surface-muted">
                <span>Shipping / Handover</span>
                <span className="tabular-nums text-on-surface">
                  {shippingTotal === 0 ? "Free" : formatRupiah(shippingTotal)}
                </span>
              </div>
              {depositTotal > 0 && (
                <div className="flex justify-between text-on-surface-muted">
                  <span>Security Deposit</span>
                  <span className="tabular-nums text-primary font-medium">
                    {formatRupiah(depositTotal)}
                  </span>
                </div>
              )}
            </div>
            <div className="pt-3 border-t border-outline flex justify-between items-baseline">
              <span className="text-sm font-semibold uppercase tracking-wider">Total</span>
              <span className="font-headline text-headline-md text-on-surface tabular-nums">
                {formatRupiah(grandTotal)}
              </span>
            </div>
          </div>

          <div className="bg-surface-container border border-outline rounded-lg p-6 flex flex-col items-center text-center gap-3">
            <div className="rounded-md bg-white p-3 flex items-center justify-center">
              <QRCodeSVG
                value={displayRef}
                size={140}
                level="M"
                bgColor="#FFFFFF"
                fgColor="#000000"
                title={`QR Code ${displayRef}`}
              />
            </div>
            <p className="font-mono text-xs text-on-surface">{displayRef}</p>
            <p className="text-xs text-on-surface-muted">
              Tunjukkan kode referensi ini saat pengambilan barang atau serah terima alat streamer di TW Basecamp.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}

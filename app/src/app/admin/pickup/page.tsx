"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  CalendarCheck,
  Camera,
  CheckCircle2,
  ExternalLink,
  Loader2,
  Package,
  QrCode,
  ScanLine,
  Search,
  X,
} from "lucide-react";
import { useAuth } from "@/components/auth/auth-context";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { cn, formatRupiah } from "@/lib/utils";
import type { Order, OrderItem, Product, RentalBooking, SubOrder } from "@/types/database";

interface PickupOrderDetail {
  order: Order;
  subOrders: (SubOrder & {
    isSelfPickup: boolean;
    items: (OrderItem & { product?: Product })[];
  })[];
  rentals: (RentalBooking & { product?: Product })[];
}

function normalizeOrderCode(raw: string): string {
  const trimmed = raw.trim();
  const match = trimmed.match(/TW-\d{4}-[A-Z0-9]+/i);
  if (match) return match[0].toUpperCase();
  return trimmed.replace(/^#/, "").toUpperCase();
}

function PickupScannerContent() {
  const searchParams = useSearchParams();
  const { profile, loading: authLoading } = useAuth();
  const isAdmin = profile?.role === "admin";

  const [codeInput, setCodeInput] = useState("");
  const [scannerOpen, setScannerOpen] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [loadingOrder, setLoadingOrder] = useState(false);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [detail, setDetail] = useState<PickupOrderDetail | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const scannerRef = useRef<{ stop: () => Promise<void>; clear: () => void } | null>(null);
  const readerId = "tw-pickup-qr-reader";

  const showToast = (msg: string) => {
    setErrorMsg(null);
    setToast(msg);
    setTimeout(() => setToast((prev) => (prev === msg ? null : prev)), 3500);
  };

  const lookupOrder = useCallback(async (rawCode: string) => {
    const cleanCode = normalizeOrderCode(rawCode);
    if (!cleanCode || !isSupabaseConfigured()) return;

    setCodeInput(cleanCode);
    setLoadingOrder(true);
    setErrorMsg(null);
    setDetail(null);

    try {
      const supabase = createClient();
      const { data: orderRaw, error: orderErr } = await supabase
        .from("orders")
        .select("*")
        .eq("order_number", cleanCode)
        .maybeSingle();

      if (orderErr) throw orderErr;
      if (!orderRaw) {
        setErrorMsg(`Order #${cleanCode} tidak ditemukan.`);
        return;
      }

      const order = orderRaw as Order;
      const { data: subsRaw } = await supabase
        .from("sub_orders")
        .select("*")
        .eq("order_id", order.id);
      const subOrders = (subsRaw ?? []) as SubOrder[];
      const subIds = subOrders.map((s) => s.id);

      const [itemsRes, bookingsRes] = await Promise.all([
        subIds.length > 0
          ? supabase.from("order_items").select("*").in("sub_order_id", subIds)
          : Promise.resolve({ data: [] }),
        subIds.length > 0
          ? supabase.from("rental_bookings").select("*").in("sub_order_id", subIds)
          : Promise.resolve({ data: [] }),
      ]);

      const orderItems = (itemsRes.data ?? []) as OrderItem[];
      const bookings = (bookingsRes.data ?? []) as RentalBooking[];
      const prodIds = Array.from(
        new Set([
          ...orderItems.map((i) => i.product_id),
          ...bookings.map((b) => b.product_id),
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

      const rentalSubIds = new Set(bookings.map((b) => b.sub_order_id).filter(Boolean));
      setDetail({
        order,
        subOrders: subOrders
          .filter((s) => !rentalSubIds.has(s.id))
          .map((s) => ({
            ...s,
            isSelfPickup: /self[- ]?pickup|pickup at tw/i.test(s.courier || ""),
            items: orderItems
              .filter((i) => i.sub_order_id === s.id)
              .map((i) => ({ ...i, product: prodMap.get(i.product_id) })),
          })),
        rentals: bookings.map((b) => ({
          ...b,
          product: prodMap.get(b.product_id),
        })),
      });
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Gagal memuat data order."
      );
    } finally {
      setLoadingOrder(false);
    }
  }, []);

  useEffect(() => {
    const initialCode = searchParams.get("code");
    if (initialCode && isAdmin) {
      lookupOrder(initialCode);
    }
  }, [searchParams, isAdmin, lookupOrder]);

  useEffect(() => {
    if (!scannerOpen) return;

    let cancelled = false;
    const startCamera = async () => {
      setCameraError(null);
      try {
        const { Html5Qrcode } = await import("html5-qrcode");
        if (cancelled) return;
        const qr = new Html5Qrcode(readerId);
        scannerRef.current = qr;

        await qr.start(
          { facingMode: "environment" },
          { fps: 10, qrbox: { width: 220, height: 220 } },
          (decodedText) => {
            if (cancelled) return;
            const code = normalizeOrderCode(decodedText);
            if (code) {
              setScannerOpen(false);
              lookupOrder(code);
            }
          },
          () => {
            // Ignore per-frame decode errors
          }
        );
      } catch (err) {
        if (!cancelled) {
          setCameraError(
            err instanceof Error
              ? `Kamera gagal dibuka: ${err.message}`
              : "Tidak dapat membuka kamera scanner."
          );
        }
      }
    };

    startCamera();

    return () => {
      cancelled = true;
      const instance = scannerRef.current;
      scannerRef.current = null;
      if (instance) {
        instance
          .stop()
          .then(() => instance.clear())
          .catch(() => {});
      }
    };
  }, [scannerOpen, lookupOrder]);

  const handleConfirmPickup = async (subId: string) => {
    if (!detail) return;
    setBusyKey(`sub-${subId}`);
    setErrorMsg(null);
    const supabase = createClient();

    let { error } = await supabase
      .from("sub_orders")
      .update({
        fulfillment_status: "completed",
        picked_up_at: new Date().toISOString(),
      })
      .eq("id", subId);

    if (error?.message?.includes("column")) {
      const retry = await supabase
        .from("sub_orders")
        .update({ fulfillment_status: "completed" })
        .eq("id", subId);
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
        event: "completed",
        orderId: detail.order.id,
        isSelfPickup: true,
      }),
    }).catch(() => {});
    showToast("Self-pickup berhasil dikonfirmasi selesai!");
    lookupOrder(detail.order.order_number);
  };

  const handleUpdateRentalStatus = async (
    booking: RentalBooking,
    nextStatus: RentalBooking["rental_status"]
  ) => {
    if (!detail) return;
    setBusyKey(`rent-${booking.id}-${nextStatus}`);
    setErrorMsg(null);
    const supabase = createClient();

    const { error } = await supabase
      .from("rental_bookings")
      .update({ rental_status: nextStatus })
      .eq("id", booking.id);

    if (error) {
      setBusyKey(null);
      setErrorMsg(error.message);
      return;
    }

    if (booking.sub_order_id && nextStatus === "returned") {
      await supabase
        .from("sub_orders")
        .update({ fulfillment_status: "completed" })
        .eq("id", booking.sub_order_id);
    }

    setBusyKey(null);
    fetch("/api/notifications/order", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        event: "rental_status",
        bookingId: booking.id,
        rentalStatus: nextStatus,
      }),
    }).catch(() => {});
    showToast(
      nextStatus === "picked_up"
        ? "Serah terima unit rental berhasil dicatat!"
        : "Pengembalian unit rental berhasil dicatat!"
    );
    lookupOrder(detail.order.order_number);
  };

  const isPaid = detail?.order.payment_status === "paid";

  return (
    <div className="min-h-dvh flex flex-col bg-surface text-on-surface">
      {/* Compact Standalone Top Bar */}
      <header className="sticky top-0 z-30 bg-surface-container/95 backdrop-blur-sm border-b border-outline">
        <div className="max-w-3xl mx-auto px-4 h-14 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <Link
              href="/admin/orders"
              aria-label="Kembali ke Admin Orders"
              className="inline-flex items-center justify-center w-9 h-9 rounded-md border border-outline bg-surface-deep hover:border-outline-strong text-on-surface-muted hover:text-on-surface shrink-0"
            >
              <ArrowLeft className="w-4 h-4" />
            </Link>
            <div className="flex items-center gap-2 min-w-0">
              <ScanLine className="w-4 h-4 text-primary shrink-0" />
              <span className="font-headline text-sm sm:text-base uppercase tracking-wide truncate">
                TW Pickup Scanner
              </span>
            </div>
          </div>

          <span
            className={cn(
              "px-2 py-0.5 rounded-sm text-[10px] font-bold uppercase tracking-wider shrink-0",
              isAdmin
                ? "bg-emerald-500/15 border border-emerald-500/40 text-emerald-400"
                : "bg-amber-500/15 border border-amber-500/40 text-amber-300"
            )}
          >
            {isAdmin ? "Admin Ready" : "Admin Only"}
          </span>
        </div>
      </header>

      <main className="flex-1 max-w-3xl w-full mx-auto px-4 py-5 sm:py-8 flex flex-col gap-5">
        {!authLoading && !isAdmin && isSupabaseConfigured() && (
          <div className="rounded-lg bg-surface-container border border-primary/60 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-sm text-on-surface">
              Halaman scanner serah terima Office TW hanya untuk <strong>Admin</strong>.
            </p>
            <Link
              href="/login?next=/admin/pickup"
              className="inline-flex items-center justify-center px-4 py-2.5 min-h-[42px] rounded-md bg-primary text-on-primary text-xs font-semibold uppercase tracking-wider shrink-0 w-full sm:w-fit"
            >
              Login Admin
            </Link>
          </div>
        )}

        <div className="flex flex-col gap-1">
          <h1 className="font-headline text-xl sm:text-2xl uppercase text-on-surface">
            QR Pickup &amp; Rental Handover
          </h1>
          <p className="text-xs sm:text-sm text-on-surface-muted leading-5">
            Scan QR Code dari halaman Order Receipt pembeli untuk serah terima Official Merch TW, produk self-pickup, atau unit rental gear.
          </p>
        </div>

        {/* Scanner & Manual Input */}
        <section className="rounded-xl bg-surface-container border border-outline p-4 sm:p-5 flex flex-col gap-4">
          <div className="flex flex-col sm:flex-row sm:items-center gap-3">
            <button
              type="button"
              onClick={() => setScannerOpen((prev) => !prev)}
              className="inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[48px] rounded-lg bg-primary hover:bg-primary-hover text-on-primary text-xs sm:text-sm font-semibold uppercase tracking-wider cursor-pointer transition-colors w-full sm:w-auto shrink-0"
            >
              {scannerOpen ? <X className="w-4 h-4" /> : <Camera className="w-4 h-4" />}
              {scannerOpen ? "Tutup Kamera" : "Buka Kamera Scan QR"}
            </button>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                lookupOrder(codeInput);
              }}
              className="flex-1 flex items-center gap-2"
            >
              <div className="relative flex-1">
                <QrCode className="w-4 h-4 text-on-surface-muted absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={codeInput}
                  onChange={(e) => setCodeInput(e.target.value)}
                  placeholder="Kode #TW-2026-XXXXXX"
                  className="w-full rounded-lg bg-surface-deep border border-outline focus:border-secondary focus:ring-0 text-sm font-mono text-on-surface pl-9 pr-3 py-3 min-h-[48px]"
                />
              </div>
              <button
                type="submit"
                disabled={loadingOrder}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-3 min-h-[48px] rounded-lg border border-outline-strong hover:border-secondary bg-surface-deep text-on-surface text-xs font-semibold uppercase tracking-wider cursor-pointer disabled:opacity-60 shrink-0"
              >
                {loadingOrder ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Search className="w-4 h-4" />
                )}
                <span className="hidden sm:inline">Cek Order</span>
              </button>
            </form>
          </div>

          {scannerOpen && (
            <div className="w-full max-w-md mx-auto flex flex-col gap-2 pt-1">
              <div
                id={readerId}
                className="w-full rounded-xl overflow-hidden border-2 border-primary/60 bg-black min-h-[280px] sm:min-h-[320px]"
              />
              {cameraError ? (
                <p className="text-xs text-amber-300 text-center leading-5">{cameraError}</p>
              ) : (
                <p className="text-xs text-on-surface-muted text-center">
                  Arahkan kamera ke QR Code pada layar HP pembeli (iOS Safari, Android Chrome &amp; Desktop).
                </p>
              )}
            </div>
          )}
        </section>

        {toast && (
          <div className="rounded bg-emerald-500/15 border border-emerald-500/40 px-4 py-2.5 text-sm text-emerald-300">
            {toast}
          </div>
        )}
        {errorMsg && (
          <div className="rounded bg-primary/15 border border-primary/40 px-4 py-2.5 text-sm text-primary">
            {errorMsg}
          </div>
        )}

        {/* Order Detail Result */}
        {loadingOrder && (
          <div className="py-10 flex items-center justify-center gap-2 text-sm text-on-surface-muted">
            <Loader2 className="w-4 h-4 animate-spin text-primary" />
            Mencari data order...
          </div>
        )}

        {detail && (
          <div className="flex flex-col gap-5">
            {/* Payment Warning / OK Banner */}
            <div
              className={cn(
                "rounded-lg p-5 border flex flex-col sm:flex-row sm:items-center justify-between gap-4",
                isPaid
                  ? "bg-emerald-500/10 border-emerald-500/40"
                  : "bg-primary/15 border-primary/60"
              )}
            >
              <div className="flex items-start gap-3">
                {isPaid ? (
                  <CheckCircle2 className="w-6 h-6 text-emerald-400 shrink-0 mt-0.5" />
                ) : (
                  <AlertTriangle className="w-6 h-6 text-primary shrink-0 mt-0.5" />
                )}
                <div className="flex flex-col gap-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-base font-bold text-on-surface">
                      #{detail.order.order_number}
                    </span>
                    <span
                      className={cn(
                        "px-2 py-0.5 rounded-sm text-[10px] font-bold uppercase",
                        isPaid
                          ? "bg-emerald-500/20 text-emerald-300"
                          : "bg-primary/25 text-primary"
                      )}
                    >
                      {detail.order.payment_status}
                    </span>
                  </div>
                  <p className="text-sm text-on-surface">
                    {isPaid
                      ? "Pembayaran terverifikasi LUNAS. Barang dapat diserahkan."
                      : "PERINGATAN: Pembayaran BELUM lunas / ditolak! Jangan serahkan barang sebelum disetujui admin."}
                  </p>
                  <p className="text-xs text-on-surface-muted">
                    Pembeli:{" "}
                    <strong className="text-on-surface">
                      {detail.order.shipping_address?.full_name || "Buyer"}
                    </strong>{" "}
                    • {detail.order.shipping_address?.whatsapp || "—"} • Total{" "}
                    <strong className="text-on-surface tabular-nums">
                      {formatRupiah(detail.order.total_amount)}
                    </strong>
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {detail.order.payment_ref?.startsWith("http") && (
                  <a
                    href={detail.order.payment_ref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded border border-outline-strong bg-surface-deep text-xs font-semibold uppercase text-on-surface hover:border-secondary"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    Bukti Bayar
                  </a>
                )}
                <Link
                  href={`/orders/status/${encodeURIComponent(detail.order.order_number)}`}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded border border-outline-strong bg-surface-deep text-xs font-semibold uppercase text-on-surface hover:border-secondary"
                >
                  Receipt
                </Link>
              </div>
            </div>

            {/* Merchandise / Self-Pickup Sub-Orders */}
            {detail.subOrders.length > 0 && (
              <section className="rounded-lg bg-surface-container border border-outline p-5 flex flex-col gap-4">
                <div className="flex items-center gap-2 border-b border-outline pb-3">
                  <Package className="w-4 h-4 text-primary" />
                  <h2 className="font-headline text-headline-sm uppercase text-on-surface">
                    Merchandise &amp; Produk ({detail.subOrders.length})
                  </h2>
                </div>

                {detail.subOrders.map((sub) => (
                  <div
                    key={sub.id}
                    className="rounded-md bg-surface-deep border border-outline p-4 flex flex-col gap-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        {sub.isSelfPickup && (
                          <span className="px-2 py-0.5 rounded-sm bg-emerald-500/15 border border-emerald-500/40 text-emerald-400 font-semibold uppercase">
                            Self-Pickup
                          </span>
                        )}
                        <span className="text-on-surface-muted">{sub.courier}</span>
                        <span className="px-2 py-0.5 rounded-sm bg-surface border border-outline uppercase font-semibold text-on-surface">
                          {sub.fulfillment_status.replace(/_/g, " ")}
                        </span>
                      </div>

                      {isPaid && sub.fulfillment_status !== "completed" && (
                        <button
                          type="button"
                          disabled={busyKey === `sub-${sub.id}`}
                          onClick={() => handleConfirmPickup(sub.id)}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold uppercase tracking-wider cursor-pointer disabled:opacity-60"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Konfirmasi Diambil
                        </button>
                      )}
                    </div>

                    <div className="divide-y divide-outline">
                      {sub.items.map((item) => (
                        <div key={item.id} className="py-2 first:pt-0 last:pb-0 flex items-center gap-3">
                          <div className="relative w-12 h-12 rounded bg-surface border border-outline overflow-hidden shrink-0">
                            <Image
                              src={item.product?.images?.[0] || "/images/orders/image_1.png"}
                              alt={item.product?.name || "Produk"}
                              fill
                              sizes="48px"
                              unoptimized
                              className="object-cover"
                            />
                          </div>
                          <div className="flex-1 min-w-0 text-xs">
                            <p className="font-semibold text-on-surface truncate">
                              {item.product?.name || "Produk"}
                            </p>
                            <p className="text-on-surface-muted">
                              {item.custom_notes ? `${item.custom_notes} • ` : ""}Qty {item.quantity}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </section>
            )}

            {/* Rental Handover */}
            {detail.rentals.length > 0 && (
              <section className="rounded-lg bg-surface-container border border-outline p-5 flex flex-col gap-4">
                <div className="flex items-center gap-2 border-b border-outline pb-3">
                  <CalendarCheck className="w-4 h-4 text-primary" />
                  <h2 className="font-headline text-headline-sm uppercase text-on-surface">
                    Serah Terima Rental Gear ({detail.rentals.length})
                  </h2>
                </div>

                {detail.rentals.map((b) => (
                  <div
                    key={b.id}
                    className="rounded-md bg-surface-deep border border-outline p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="relative w-14 h-14 rounded bg-surface border border-outline overflow-hidden shrink-0">
                        <Image
                          src={b.product?.images?.[0] || "/images/orders/image_3.png"}
                          alt={b.product?.name || "Rental Gear"}
                          fill
                          sizes="56px"
                          unoptimized
                          className="object-cover"
                        />
                      </div>
                      <div className="min-w-0 text-xs flex flex-col gap-0.5">
                        <p className="font-semibold text-on-surface truncate">
                          {b.product?.name || "Streamer Gear"}
                        </p>
                        <p className="text-on-surface-muted">
                          {b.start_date} → {b.end_date} ({b.total_days} hari)
                        </p>
                        <p className="text-primary font-semibold tabular-nums">
                          Deposit: {formatRupiah(b.deposit_amount)}
                        </p>
                        <span className="uppercase font-semibold text-emerald-400">
                          Status: {b.rental_status.replace(/_/g, " ")}
                        </span>
                      </div>
                    </div>

                    {isPaid && (
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {b.rental_status === "reserved" && (
                          <button
                            type="button"
                            disabled={busyKey === `rent-${b.id}-picked_up`}
                            onClick={() => handleUpdateRentalStatus(b, "picked_up")}
                            className="px-4 py-2 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold uppercase tracking-wider cursor-pointer disabled:opacity-60"
                          >
                            Serah Terima Unit
                          </button>
                        )}
                        {b.rental_status === "picked_up" && (
                          <button
                            type="button"
                            disabled={busyKey === `rent-${b.id}-returned`}
                            onClick={() => handleUpdateRentalStatus(b, "returned")}
                            className="px-4 py-2 rounded bg-secondary hover:bg-secondary/90 text-on-secondary text-xs font-semibold uppercase tracking-wider cursor-pointer disabled:opacity-60"
                          >
                            Tandai Dikembalikan
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </section>
            )}
          </div>
        )}
      </main>
    </div>
  );
}

export default function AdminPickupPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-surface text-sm text-on-surface-muted">
          Memuat scanner pickup...
        </div>
      }
    >
      <PickupScannerContent />
    </Suspense>
  );
}

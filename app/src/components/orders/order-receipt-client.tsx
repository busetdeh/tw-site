"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  ArrowLeft,
  CalendarCheck,
  Check,
  Copy,
  Package,
  QrCode,
  Truck,
} from "lucide-react";
import { formatRupiah } from "@/lib/utils";

interface OrderReceiptClientProps {
  orderNumber: string;
  paymentMethod?: string;
}

const ORDER_ITEMS = [
  {
    id: "item-1",
    badge: "OFFICIAL TW",
    badgeClass: "bg-secondary text-on-secondary",
    meta: "Size L • Qty 1",
    title: "TW Carbon Pit Tee",
    sub: "Fulfilled from TW Basecamp • Tracking #TW-MERCH-902",
    price: 225000,
    status: "Packing",
    image: "/images/orders/image_1.png",
  },
  {
    id: "item-2",
    badge: "MEMBER SPAREPART",
    badgeClass: "bg-tertiary text-on-tertiary border border-outline-strong",
    meta: "Qty 1 • Used",
    title: "DJI O3 Air Unit (Like New)",
    sub: "Seller: @RyuSpeed (Surabaya) • JNE YES Rp 24.000",
    price: 2850000,
    status: "Awaiting Pickup",
    image: "/images/orders/image_2.png",
  },
];

const BOOKINGS = [
  {
    id: "book-1",
    badge: "RENTAL #RNT-409",
    badgeClass: "bg-surface border border-primary text-on-surface",
    date: "12–15 Jan 2026 (3 Days)",
    title: "Ground Station Streamer Pack",
    sub: "Rp 150.000/day • Refundable Deposit Rp 200.000 Held",
    price: 450000,
    status: "Slot Confirmed",
    image: "/images/orders/image_3.png",
  },
  {
    id: "book-2",
    badge: "BENCH #REP-118",
    badgeClass: "bg-tertiary text-on-tertiary border border-outline-strong",
    date: "22 Dec 2026 • 13:00 WIB",
    title: "Build, Soldering & Blackbox PID Tune",
    sub: 'Rig: Apex 5" Freestyle • Technician: @GarudaFPV',
    price: 150000,
    status: "Booked",
    image: "/images/orders/image_4.png",
  },
];

const METHOD_LABELS: Record<string, string> = {
  qris: "QRIS Instant",
  va: "BCA Virtual Account",
  ewallet: "GoPay / OVO E-Wallet",
};

export function OrderReceiptClient({
  orderNumber,
  paymentMethod,
}: OrderReceiptClientProps) {
  const [copied, setCopied] = useState(false);

  const displayRef = orderNumber.startsWith("#") ? orderNumber : `#${orderNumber}`;
  const methodLabel =
    (paymentMethod && METHOD_LABELS[paymentMethod.toLowerCase()]) ||
    "BCA Virtual Account";
  const shortCode = orderNumber.replace(/^#/, "").split("-").pop() || "0891";

  const handleCopy = () => {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(displayRef).catch(() => {});
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="max-w-7xl w-full mx-auto px-4 lg:px-6 py-8 lg:py-16 flex flex-col gap-8">
      {/* Top Back & Receipt Header */}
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
              <span className="px-2 py-1 rounded-sm bg-secondary text-on-secondary font-label text-label-sm uppercase tracking-wider">
                PAID • VERIFIED
              </span>
              <span className="font-label text-label-md uppercase text-on-surface-muted tabular-nums">
                21 DEC 2026 • 14:22 WIB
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

      {/* Main 12-Col Receipt Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left 8 Columns */}
        <div className="lg:col-span-8 flex flex-col gap-6">
          {/* Buyer & Fulfillment Info */}
          <section
            aria-label="Buyer and fulfillment details"
            className="bg-surface-container border border-outline rounded-lg p-6 grid grid-cols-1 sm:grid-cols-3 gap-6"
          >
            <div className="flex flex-col gap-1">
              <span className="font-label text-label-sm uppercase text-on-surface-muted">
                Buyer / Pilot
              </span>
              <span className="font-title text-title-md text-on-surface">
                Raka Pratama
              </span>
              <span className="font-body text-body-sm text-on-surface-muted">
                @VortexFPV • Jakarta Selatan
              </span>
            </div>
            <div className="flex flex-col gap-1">
              <span className="font-label text-label-sm uppercase text-on-surface-muted">
                Shipping Address
              </span>
              <span className="font-title text-title-md text-on-surface">
                Kemang Raya No. 48
              </span>
              <span className="font-body text-body-sm text-on-surface-muted">
                Jakarta Selatan 12730 • JNE YES
              </span>
            </div>
            <div className="flex flex-col gap-1">
              <span className="font-label text-label-sm uppercase text-on-surface-muted">
                Basecamp Pickup
              </span>
              <span className="font-title text-title-md text-on-surface">
                TW Basecamp Jaksel
              </span>
              <span className="font-body text-body-sm text-on-surface-muted tabular-nums">
                Mon–Sun • 10:00–20:00 WIB
              </span>
            </div>
          </section>

          {/* Marketplace & Official Merch Items */}
          <section
            aria-label="Purchased items"
            className="bg-surface-container border border-outline rounded-lg overflow-hidden"
          >
            <header className="px-6 py-4 border-b border-outline flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Package className="w-5 h-5 text-on-surface" />
                <h2 className="font-headline text-headline-sm uppercase text-on-surface">
                  MARKETPLACE &amp; MERCH ORDERS
                </h2>
              </div>
              <span className="px-2 py-1 rounded-sm bg-tertiary text-on-tertiary border border-outline-strong font-label text-label-sm uppercase">
                {ORDER_ITEMS.length} ITEMS
              </span>
            </header>

            <div className="divide-y divide-outline">
              {ORDER_ITEMS.map((item) => (
                <div
                  key={item.id}
                  className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="flex items-center gap-4">
                    <div className="relative w-16 h-16 rounded overflow-hidden border border-outline bg-surface-deep shrink-0">
                      <Image
                        src={item.image}
                        alt={item.title}
                        fill
                        sizes="64px"
                        className="object-cover"
                      />
                    </div>
                    <div className="flex flex-col gap-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`px-1.5 py-0.5 rounded-sm font-label text-label-sm uppercase ${item.badgeClass}`}
                        >
                          {item.badge}
                        </span>
                        <span className="font-body text-body-sm text-on-surface-muted tabular-nums">
                          {item.meta}
                        </span>
                      </div>
                      <h3 className="font-title text-title-md text-on-surface">
                        {item.title}
                      </h3>
                      <p className="font-body text-body-sm text-on-surface-muted">
                        {item.sub}
                      </p>
                    </div>
                  </div>
                  <div className="flex sm:flex-col items-center sm:items-end justify-between gap-1 shrink-0">
                    <span className="font-title text-title-md text-on-surface tabular-nums">
                      {formatRupiah(item.price)}
                    </span>
                    <span className="px-2 py-1 rounded-sm bg-surface border border-outline-strong text-on-surface font-label text-label-sm uppercase">
                      {item.status}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Gear Rental & Basecamp Bookings */}
          <section
            aria-label="Gear rental and service bookings"
            className="bg-surface-container border border-outline rounded-lg overflow-hidden"
          >
            <header className="px-6 py-4 border-b border-outline flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <CalendarCheck className="w-5 h-5 text-on-surface" />
                <h2 className="font-headline text-headline-sm uppercase text-on-surface">
                  RENTAL &amp; BASECAMP BOOKINGS
                </h2>
              </div>
              <span className="px-2 py-1 rounded-sm bg-surface border border-primary text-on-surface font-label text-label-sm uppercase">
                {BOOKINGS.length} BOOKINGS
              </span>
            </header>

            <div className="divide-y divide-outline">
              {BOOKINGS.map((booking) => (
                <div
                  key={booking.id}
                  className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="flex items-center gap-4">
                    <div className="relative w-16 h-16 rounded overflow-hidden border border-outline bg-surface-deep shrink-0">
                      <Image
                        src={booking.image}
                        alt={booking.title}
                        fill
                        sizes="64px"
                        className="object-cover"
                      />
                    </div>
                    <div className="flex flex-col gap-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`px-1.5 py-0.5 rounded-sm font-label text-label-sm uppercase ${booking.badgeClass}`}
                        >
                          {booking.badge}
                        </span>
                        <span className="font-body text-body-sm text-on-surface-muted tabular-nums">
                          {booking.date}
                        </span>
                      </div>
                      <h3 className="font-title text-title-md text-on-surface">
                        {booking.title}
                      </h3>
                      <p className="font-body text-body-sm text-on-surface-muted tabular-nums">
                        {booking.sub}
                      </p>
                    </div>
                  </div>
                  <div className="flex sm:flex-col items-center sm:items-end justify-between gap-1 shrink-0">
                    <span className="font-title text-title-md text-on-surface tabular-nums">
                      {formatRupiah(booking.price)}
                    </span>
                    <span className="px-2 py-1 rounded-sm bg-secondary text-on-secondary font-label text-label-sm uppercase">
                      {booking.status}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>

        {/* Right 4 Columns: QR Pickup Pass & Payment Summary */}
        <aside className="lg:col-span-4 flex flex-col gap-6 lg:sticky lg:top-24">
          {/* Basecamp Verification Pass */}
          <div className="bg-surface-container border border-outline rounded-lg p-6 flex flex-col items-center text-center gap-4">
            <div className="w-full flex items-center justify-between border-b border-outline pb-2">
              <span className="font-label text-label-md uppercase text-on-surface">
                BASECAMP PICKUP PASS
              </span>
              <span className="font-label text-label-sm uppercase text-on-surface-muted tabular-nums">
                TW-{shortCode}
              </span>
            </div>

            <div className="w-36 h-36 rounded-md bg-secondary text-on-secondary flex items-center justify-center border border-outline-strong p-3">
              <QrCode className="w-full h-full" strokeWidth={1.5} />
            </div>

            <div className="flex flex-col gap-1">
              <span className="font-title text-title-md text-on-surface tabular-nums">
                CODE: TW-RCPT-{shortCode}
              </span>
              <p className="font-body text-body-sm text-on-surface-muted">
                Show this pass at TW Basecamp Jakarta Selatan to collect merch,
                rental kits, or drop off your rig.
              </p>
            </div>
          </div>

          {/* Payment Summary */}
          <div className="bg-surface-container border border-outline rounded-lg p-6 flex flex-col gap-4">
            <h2 className="font-headline text-headline-sm uppercase text-on-surface border-b border-outline pb-2">
              PAYMENT SUMMARY
            </h2>

            <div className="flex flex-col gap-2 text-body-sm font-body">
              <div className="flex items-center justify-between gap-2">
                <span className="text-on-surface-muted">Merch &amp; Spareparts (2)</span>
                <span className="text-on-surface tabular-nums">Rp 3.075.000</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-on-surface-muted">Rental &amp; Repair Bookings (2)</span>
                <span className="text-on-surface tabular-nums">Rp 600.000</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-on-surface-muted">Shipping (JNE YES • SBY–JKT)</span>
                <span className="text-on-surface tabular-nums">Rp 24.000</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-on-surface-muted">Refundable Rental Deposit</span>
                <span className="text-primary font-medium tabular-nums">Rp 200.000</span>
              </div>
            </div>

            <div className="border-t border-outline pt-4 flex items-center justify-between gap-2">
              <span className="font-label text-label-lg uppercase text-on-surface">
                Total Paid
              </span>
              <span className="font-headline text-headline-md text-on-surface tabular-nums">
                Rp 3.899.000
              </span>
            </div>

            <div className="pt-1 flex flex-col gap-2">
              <Link
                href="/shop"
                className="w-full inline-flex items-center justify-center px-4 py-2 min-h-[40px] rounded border border-secondary bg-transparent hover:bg-secondary hover:text-on-secondary text-on-surface font-label text-label-md uppercase tracking-wider transition-colors"
              >
                Continue Shopping
              </Link>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}

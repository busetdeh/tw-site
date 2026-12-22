"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Lock, ShieldCheck } from "lucide-react";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { formatRupiah } from "@/lib/utils";

const COURIER_OPTIONS = [
  { label: "JNE Reguler (2–3 days)", value: 18000 },
  { label: "SiCepat BEST (1 day)", value: 28000 },
  { label: "Instant Courier", value: 45000 },
];

export default function CheckoutPage() {
  const router = useRouter();
  const [courier1, setCourier1] = useState(18000);
  const [courier2, setCourier2] = useState(22000);
  const [rentalHandover, setRentalHandover] = useState(0);
  const [paymentMethod, setPaymentMethod] = useState<"qris" | "va" | "ewallet">("qris");
  const [submitted, setSubmitted] = useState(false);

  const itemsSubtotal = 1125000;
  const mandatoryDeposit = 200000;
  const shippingTotal = courier1 + courier2 + rentalHandover;
  const grandTotal = itemsSubtotal + shippingTotal + mandatoryDeposit;

  return (
    <div className="min-h-screen flex flex-col bg-surface">
      <Navbar />

      <main className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-4 lg:px-6 py-6 sm:py-8 lg:py-12 flex flex-col gap-5 sm:gap-6">
        <div className="flex items-center justify-between">
          <Link
            href="/shop"
            className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-on-surface-muted hover:text-on-surface"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Marketplace
          </Link>
          <span className="text-xs font-semibold uppercase tracking-wider text-on-surface-muted">
            Multi-Seller Escrow Checkout
          </span>
        </div>

        <h1 className="font-headline text-display-md-mobile lg:text-display-md uppercase text-on-surface">
          CHECKOUT
        </h1>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left Forms */}
          <div className="lg:col-span-7 flex flex-col gap-6">
            {/* Contact */}
            <section className="rounded-md bg-surface-container border border-outline p-4 sm:p-5 flex flex-col gap-4">
              <h2 className="text-sm font-semibold uppercase tracking-wider text-on-surface">
                1. Buyer / Pilot Contact
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <input type="text" placeholder="Full Name" defaultValue="Rama Pratama" className="rounded bg-surface border border-outline text-sm px-3 py-2.5 text-on-surface focus:border-secondary focus:ring-0" />
                <input type="tel" placeholder="WhatsApp Number" defaultValue="081234567890" className="rounded bg-surface border border-outline text-sm px-3 py-2.5 text-on-surface focus:border-secondary focus:ring-0" />
              </div>
              <input type="email" placeholder="Email Address" defaultValue="pilot@throttlewarriors.id" className="rounded bg-surface border border-outline text-sm px-3 py-2.5 text-on-surface focus:border-secondary focus:ring-0" />
            </section>

            {/* Address */}
            <section className="rounded-md bg-surface-container border border-outline p-4 sm:p-5 flex flex-col gap-4">
              <h2 className="text-sm font-semibold uppercase tracking-wider text-on-surface">
                2. Shipping Address (RajaOngkir)
              </h2>
              <input type="text" placeholder="Street address, unit, landmark" defaultValue="Jl. Kemang Raya No. 42, Jakarta Selatan" className="rounded bg-surface border border-outline text-sm px-3 py-2.5 text-on-surface focus:border-secondary focus:ring-0" />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <input type="text" placeholder="City / District" defaultValue="Jakarta Selatan" className="rounded bg-surface border border-outline text-sm px-3 py-2.5 text-on-surface focus:border-secondary focus:ring-0" />
                <input type="text" placeholder="Postal Code" defaultValue="12730" className="rounded bg-surface border border-outline text-sm px-3 py-2.5 text-on-surface focus:border-secondary focus:ring-0" />
              </div>
            </section>

            {/* Grouped Fulfillment */}
            <section className="flex flex-col gap-4">
              <h2 className="text-sm font-semibold uppercase tracking-wider text-on-surface">
                3. Fulfillment per Seller &amp; Rental
              </h2>

              <div className="rounded-md bg-surface-container border border-outline p-4 flex flex-col gap-3">
                <div className="flex items-center justify-between text-xs uppercase tracking-wider">
                  <span className="font-semibold text-on-surface">Shipment 1 • Official TW (Jakarta)</span>
                  <span className="text-on-surface-muted">1 Item • 260g</span>
                </div>
                <p className="text-sm text-on-surface-muted">TW Carbon Pit Tee (Size L) — Rp 225.000</p>
                <select
                  aria-label="Courier for Official TW"
                  value={courier1}
                  onChange={(e) => setCourier1(Number(e.target.value))}
                  className="rounded bg-surface border border-outline text-sm px-3 py-2 text-on-surface focus:border-secondary focus:ring-0"
                >
                  {COURIER_OPTIONS.map((c) => (
                    <option key={c.label} value={c.value}>
                      {c.label} — {formatRupiah(c.value)}
                    </option>
                  ))}
                </select>
              </div>

              <div className="rounded-md bg-surface-container border border-outline p-4 flex flex-col gap-3">
                <div className="flex items-center justify-between text-xs uppercase tracking-wider">
                  <span className="font-semibold text-on-surface">Shipment 2 • @VortexFPV (Bandung)</span>
                  <span className="text-on-surface-muted">1 Item • 120g</span>
                </div>
                <p className="text-sm text-on-surface-muted">T-Motor F60 Pro V 1950KV (Used) — Rp 450.000</p>
                <select
                  aria-label="Courier for @VortexFPV"
                  value={courier2}
                  onChange={(e) => setCourier2(Number(e.target.value))}
                  className="rounded bg-surface border border-outline text-sm px-3 py-2 text-on-surface focus:border-secondary focus:ring-0"
                >
                  <option value={22000}>JNE Reguler (2–3 days) — Rp 22.000</option>
                  <option value={32000}>SiCepat BEST (1 day) — Rp 32.000</option>
                </select>
              </div>

              <div className="rounded-md bg-surface-container border border-primary/60 p-4 flex flex-col gap-3">
                <div className="flex items-center justify-between text-xs uppercase tracking-wider">
                  <span className="font-semibold text-primary">Rental • TW Streamer Gear (24–27 Jan)</span>
                  <span className="px-1.5 py-0.5 rounded-sm bg-secondary text-on-secondary text-[10px] font-bold">
                    DEPOSIT REQUIRED
                  </span>
                </div>
                <p className="text-sm text-on-surface-muted">
                  Ground Station Streamer Pack (3 Days) — Rp 450.000 + Deposit Rp 200.000
                </p>
                <div className="flex flex-wrap gap-3 text-sm">
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name="rental-handover"
                      checked={rentalHandover === 0}
                      onChange={() => setRentalHandover(0)}
                      className="text-primary focus:ring-0 bg-surface border-outline"
                    />
                    <span>Basecamp Pickup (Free)</span>
                  </label>
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name="rental-handover"
                      checked={rentalHandover === 35000}
                      onChange={() => setRentalHandover(35000)}
                      className="text-primary focus:ring-0 bg-surface border-outline"
                    />
                    <span>Instant Courier (Rp 35.000)</span>
                  </label>
                </div>
              </div>
            </section>

            {/* Payment Method */}
            <section className="rounded-md bg-surface-container border border-outline p-4 sm:p-5 flex flex-col gap-3">
              <h2 className="text-sm font-semibold uppercase tracking-wider text-on-surface">
                4. Payment Method (Midtrans / Xendit)
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {[
                  { id: "qris", title: "QRIS", sub: "Instant scan" },
                  { id: "va", title: "Virtual Account", sub: "BCA / Mandiri / BNI" },
                  { id: "ewallet", title: "E-Wallet", sub: "GoPay / OVO" },
                ].map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setPaymentMethod(m.id as "qris" | "va" | "ewallet")}
                    className={`p-3 rounded-md text-left cursor-pointer transition-colors ${
                      paymentMethod === m.id
                        ? "border-2 border-primary bg-surface-container-high"
                        : "border border-outline bg-surface hover:border-outline-strong"
                    }`}
                  >
                    <p className="text-sm font-semibold text-on-surface">{m.title}</p>
                    <p className="text-xs text-on-surface-muted">{m.sub}</p>
                  </button>
                ))}
              </div>
            </section>
          </div>

          {/* Right Summary */}
          <aside className="lg:col-span-5 lg:sticky lg:top-24 rounded-md bg-surface-container border border-outline p-4 sm:p-6 flex flex-col gap-4">
            <h2 className="font-headline text-headline-sm uppercase text-on-surface">
              ORDER SUMMARY
            </h2>

            <div className="flex flex-col gap-2 text-sm">
              <div className="flex justify-between text-on-surface-muted">
                <span>Items &amp; Rental Subtotal</span>
                <span className="tabular-nums text-on-surface">{formatRupiah(itemsSubtotal)}</span>
              </div>
              <div className="flex justify-between text-on-surface-muted">
                <span>Shipping (2 Shipments)</span>
                <span className="tabular-nums text-on-surface">{formatRupiah(shippingTotal)}</span>
              </div>
              <div className="flex justify-between text-on-surface-muted">
                <span>Mandatory Rental Deposit</span>
                <span className="tabular-nums text-primary font-medium">{formatRupiah(mandatoryDeposit)}</span>
              </div>
            </div>

            <div className="pt-3 border-t border-outline flex justify-between items-baseline">
              <span className="text-sm font-semibold uppercase tracking-wider">Total</span>
              <span className="font-headline text-headline-lg text-on-surface tabular-nums">
                {formatRupiah(grandTotal)}
              </span>
            </div>

            {submitted && (
              <div className="p-3 rounded bg-surface border border-primary/50 text-xs text-on-surface flex items-center justify-between gap-2">
                <span>
                  Demo invoice created via <strong>{paymentMethod.toUpperCase()}</strong>!
                </span>
                <Link
                  href={`/orders/status/TW-2026-0891?method=${paymentMethod}`}
                  className="text-primary font-semibold uppercase tracking-wider hover:underline shrink-0"
                >
                  View Receipt
                </Link>
              </div>
            )}

            <button
              type="button"
              onClick={() => {
                setSubmitted(true);
                router.push(`/orders/status/TW-2026-0891?method=${paymentMethod}`);
              }}
              className="w-full inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded bg-primary hover:bg-primary-hover text-on-primary text-sm font-semibold uppercase tracking-wider transition-colors cursor-pointer"
            >
              <Lock className="w-4 h-4" />
              {submitted ? "Invoice Generated" : "Pay Now"}
            </button>

            <p className="inline-flex items-center justify-center gap-1.5 text-xs text-on-surface-muted text-center">
              <ShieldCheck className="w-4 h-4 shrink-0" />
              Payment held safely in escrow until items are received.
            </p>
          </aside>
        </div>
      </main>

      <Footer />
    </div>
  );
}

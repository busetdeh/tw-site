"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, CalendarDays, CheckCircle2, ShieldAlert } from "lucide-react";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { Pagination } from "@/components/ui/pagination";
import { useCart } from "@/components/layout/cart-context";
import { MARKETPLACE_ITEMS } from "@/data/mock-data";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { cn, formatRupiah } from "@/lib/utils";
import type { Product } from "@/types/database";

const DEMO_RENTAL = MARKETPLACE_ITEMS.find((i) => i.listingType === "rental")!;

interface RentalUnit {
  id: string;
  slug: string;
  title: string;
  price: number;
  depositAmount: number;
  image: string;
  description: string;
  includedItems: string[];
}

const RENTALS_PER_PAGE = 6;

const DEFAULT_INCLUDED = DEMO_RENTAL.includedItems ?? [
  "Ground Station Monitor & Receiver",
  "Capture Card & HDMI Cables",
  "Tripod / Power Bank Kit",
  "Hardcase Pelican-style",
];

export default function StreamerGearRentalPage() {
  const [units, setUnits] = useState<RentalUnit[]>([
    {
      id: "demo-rental",
      slug: DEMO_RENTAL.slug,
      title: DEMO_RENTAL.title,
      price: DEMO_RENTAL.price,
      depositAmount: DEMO_RENTAL.depositAmount ?? 200000,
      image: DEMO_RENTAL.image,
      description: DEMO_RENTAL.description,
      includedItems: DEFAULT_INCLUDED,
    },
  ]);
  const [selectedUnitId, setSelectedUnitId] = useState("demo-rental");
  const [unitPage, setUnitPage] = useState(1);
  const [startDate, setStartDate] = useState("2026-01-24");
  const [endDate, setEndDate] = useState("2026-01-27");
  const [handover, setHandover] = useState<"pickup" | "courier">("pickup");
  const { addItem } = useCart();

  useEffect(() => {
    if (!isSupabaseConfigured()) return;
    const supabase = createClient();
    supabase
      .from("products")
      .select("*")
      .eq("listing_type", "rental")
      .eq("moderation_status", "approved")
      .eq("is_active", true)
      .order("created_at", { ascending: false })
      .then(({ data }) => {
        if (!data || data.length === 0) return;
        const mapped: RentalUnit[] = (data as Product[]).map((p) => ({
          id: p.id,
          slug: p.slug,
          title: p.name,
          price: p.base_price,
          depositAmount: p.deposit_amount > 0 ? p.deposit_amount : 200000,
          image: p.images?.[0] || DEMO_RENTAL.image,
          description: p.description || DEMO_RENTAL.description,
          includedItems: DEFAULT_INCLUDED,
        }));
        setUnits(mapped);
        setSelectedUnitId(mapped[0].id);
      });
  }, []);

  const currentUnit = units.find((u) => u.id === selectedUnitId) ?? units[0];

  const days = Math.max(
    1,
    Math.ceil(
      (new Date(endDate).getTime() - new Date(startDate).getTime()) /
        (1000 * 60 * 60 * 24)
    ) || 1
  );
  const deposit = currentUnit.depositAmount;
  const rentalFee = days * currentUnit.price;
  const deliveryFee = handover === "courier" ? 35000 : 0;

  return (
    <div className="min-h-screen flex flex-col bg-surface">
      <Navbar />

      <main className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-4 lg:px-6 py-6 sm:py-8 lg:py-12 flex flex-col gap-5 sm:gap-6">
        <Link
          href="/shop"
          className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-on-surface-muted hover:text-on-surface w-fit"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Marketplace
        </Link>

        {units.length > 1 && (
          <div className="flex flex-col gap-4">
            <div className="flex flex-wrap gap-2">
              {units
                .slice(
                  (Math.min(unitPage, Math.max(1, Math.ceil(units.length / RENTALS_PER_PAGE))) - 1) * RENTALS_PER_PAGE,
                  Math.min(unitPage, Math.max(1, Math.ceil(units.length / RENTALS_PER_PAGE))) * RENTALS_PER_PAGE
                )
                .map((u) => (
                  <button
                    key={u.id}
                    type="button"
                    onClick={() => setSelectedUnitId(u.id)}
                    className={cn(
                      "px-4 py-2 rounded text-xs font-semibold uppercase tracking-wider cursor-pointer transition-colors",
                      u.id === currentUnit.id
                        ? "bg-primary text-on-primary"
                        : "bg-surface-container border border-outline text-on-surface-muted hover:text-on-surface"
                    )}
                  >
                    {u.title}
                  </button>
                ))}
            </div>
            <Pagination
              currentPage={unitPage}
              totalItems={units.length}
              pageSize={RENTALS_PER_PAGE}
              onPageChange={setUnitPage}
              className="pt-3"
            />
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12">
          {/* Left Photo + Box Contents */}
          <div className="lg:col-span-6 flex flex-col gap-6">
            <div className="relative aspect-square rounded-md bg-surface-deep border border-outline overflow-hidden">
              <Image
                src={currentUnit.image}
                alt={currentUnit.title}
                fill
                priority
                sizes="(max-width: 1024px) 100vw, 50vw"
                unoptimized={currentUnit.image.startsWith("http")}
                className="object-cover"
              />
              <span className="absolute top-4 left-4 px-2.5 py-1 rounded-sm bg-primary text-on-primary text-xs font-semibold uppercase tracking-wider">
                STREAMER GEAR RENTAL
              </span>
            </div>

            <section className="rounded-md bg-surface-container border border-outline p-5 flex flex-col gap-3">
              <h2 className="text-sm font-semibold uppercase tracking-wider text-on-surface">
                What&apos;s Included in the Hardcase
              </h2>
              <ul className="flex flex-col gap-2">
                {currentUnit.includedItems.map((inc) => (
                  <li key={inc} className="flex items-center gap-2 text-sm text-on-surface-muted">
                    <CheckCircle2 className="w-4 h-4 text-primary shrink-0" />
                    <span>{inc}</span>
                  </li>
                ))}
              </ul>
            </section>
          </div>

          {/* Right Booking Form */}
          <div className="lg:col-span-6 flex flex-col gap-6">
            <div className="flex flex-col gap-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h1 className="font-headline text-display-md-mobile lg:text-display-md uppercase text-on-surface">
                  {currentUnit.title}
                </h1>
                <Link
                  href={`/rentals/${currentUnit.slug}`}
                  className="text-xs font-semibold uppercase tracking-wider text-primary hover:underline"
                >
                  Open Unit Page →
                </Link>
              </div>
              <div className="flex items-baseline gap-3">
                <span className="font-headline text-headline-lg text-on-surface tabular-nums">
                  {formatRupiah(currentUnit.price)}
                </span>
                <span className="text-sm text-on-surface-muted uppercase font-semibold">/ day</span>
              </div>
              <p className="text-sm text-on-surface-muted leading-6">{currentUnit.description}</p>
            </div>

            {/* Date Picker */}
            <div className="rounded-md bg-surface-container border border-outline p-5 flex flex-col gap-4">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-on-surface">
                  <CalendarDays className="w-4 h-4 text-primary" />
                  Select Rental Dates
                </span>
                <span className="px-2 py-0.5 rounded-sm bg-success/20 text-green-400 text-xs font-semibold uppercase">
                  Available ({days} {days === 1 ? "Day" : "Days"})
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="flex flex-col gap-1 text-xs font-semibold uppercase text-on-surface-muted">
                  Start Date
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="rounded bg-surface border border-outline text-sm text-on-surface px-3 py-2 focus:border-secondary focus:ring-0"
                  />
                </label>
                <label className="flex flex-col gap-1 text-xs font-semibold uppercase text-on-surface-muted">
                  End Date
                  <input
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="rounded bg-surface border border-outline text-sm text-on-surface px-3 py-2 focus:border-secondary focus:ring-0"
                  />
                </label>
              </div>
            </div>

            {/* Handover Option */}
            <div className="flex flex-col gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-on-surface-muted">
                Handover Method
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setHandover("pickup")}
                  className={`p-3.5 rounded-md border text-left cursor-pointer transition-colors ${
                    handover === "pickup"
                      ? "border-2 border-primary bg-surface-container-high"
                      : "border-outline bg-surface-container hover:border-outline-strong"
                  }`}
                >
                  <p className="text-sm font-semibold text-on-surface">Pickup at TW Basecamp</p>
                  <p className="text-xs text-on-surface-muted">Jakarta Selatan • Free</p>
                </button>
                <button
                  type="button"
                  onClick={() => setHandover("courier")}
                  className={`p-3.5 rounded-md border text-left cursor-pointer transition-colors ${
                    handover === "courier"
                      ? "border-2 border-primary bg-surface-container-high"
                      : "border-outline bg-surface-container hover:border-outline-strong"
                  }`}
                >
                  <p className="text-sm font-semibold text-on-surface">Instant Courier</p>
                  <p className="text-xs text-on-surface-muted">Jabodetabek • Rp 35.000</p>
                </button>
              </div>
            </div>

            {/* Transparent Cost Breakdown */}
            <div className="rounded-md bg-surface-container border border-outline p-5 flex flex-col gap-3">
              <div className="flex items-center justify-between text-sm">
                <span className="text-on-surface-muted">
                  Rental ({days} {days === 1 ? "day" : "days"} × {formatRupiah(currentUnit.price)})
                </span>
                <span className="text-on-surface tabular-nums">{formatRupiah(rentalFee)}</span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="inline-flex items-center gap-2 text-on-surface-muted">
                  Security Deposit
                  <span className="px-1.5 py-0.5 rounded-sm bg-secondary text-on-secondary text-[10px] font-bold uppercase">
                    Required
                  </span>
                </span>
                <span className="text-on-surface tabular-nums">{formatRupiah(deposit)}</span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-on-surface-muted">Handover / Courier</span>
                <span className="text-on-surface tabular-nums">
                  {deliveryFee === 0 ? "Free" : formatRupiah(deliveryFee)}
                </span>
              </div>
              <div className="pt-3 border-t border-outline flex items-center justify-between">
                <span className="text-sm font-semibold uppercase tracking-wider text-on-surface">
                  Total Payable
                </span>
                <span className="font-headline text-headline-md text-on-surface tabular-nums">
                  {formatRupiah(rentalFee + deposit + deliveryFee)}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() =>
                addItem({
                  id: `${currentUnit.slug}-${startDate}-${endDate}`,
                  title: currentUnit.title,
                  seller: `TW Basecamp (${startDate} → ${endDate})`,
                  price: currentUnit.price,
                  quantity: 1,
                  image: currentUnit.image,
                  variant: `${days} Days Rental`,
                  isRental: true,
                  rentalDays: days,
                  depositAmount: deposit,
                })
              }
              className="w-full px-6 py-3.5 rounded bg-primary hover:bg-primary-hover text-on-primary text-sm font-semibold uppercase tracking-wider transition-colors cursor-pointer"
            >
              Book Rental
            </button>

            <p className="inline-flex items-start gap-2 text-xs text-on-surface-muted">
              <ShieldAlert className="w-4 h-4 text-primary shrink-0 mt-0.5" />
              Security deposit is 100% refundable after admin verifies the returned gear is complete and undamaged.
            </p>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}

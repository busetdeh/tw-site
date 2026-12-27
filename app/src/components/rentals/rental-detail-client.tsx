"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { CalendarDays, CheckCircle2, ShieldAlert } from "lucide-react";
import { useCart } from "@/components/layout/cart-context";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { cn, formatRupiah } from "@/lib/utils";

export interface RentalDetailData {
  id: string;
  slug: string;
  title: string;
  dailyRate: number;
  depositAmount: number;
  image: string;
  originCity: string;
  description: string;
  includedItems: string[];
  isLive?: boolean;
}

function addDays(dateStr: string, count: number): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  if (!y || !m || !d) return dateStr;
  const dt = new Date(Date.UTC(y, m - 1, d + count));
  return dt.toISOString().slice(0, 10);
}

function getTodayDateKey(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(
    now.getDate()
  ).padStart(2, "0")}`;
}

export function RentalDetailClient({
  unit,
  initialStartDate,
}: {
  unit: RentalDetailData;
  initialStartDate?: string;
}) {
  const todayStr = getTodayDateKey();
  const [startDate, setStartDate] = useState(() => {
    if (
      initialStartDate &&
      /^\d{4}-\d{2}-\d{2}$/.test(initialStartDate) &&
      initialStartDate >= todayStr
    ) {
      return initialStartDate;
    }
    const d = new Date();
    d.setDate(d.getDate() + 2);
    return d.toISOString().slice(0, 10);
  });
  const [endDate, setEndDate] = useState(() => {
    if (
      initialStartDate &&
      /^\d{4}-\d{2}-\d{2}$/.test(initialStartDate) &&
      initialStartDate >= todayStr
    ) {
      return addDays(initialStartDate, 1);
    }
    const d = new Date();
    d.setDate(d.getDate() + 5);
    return d.toISOString().slice(0, 10);
  });
  const [handover, setHandover] = useState<"pickup" | "courier">("pickup");
  const [isConflict, setIsConflict] = useState(false);
  const [checkingAvail, setCheckingAvail] = useState(false);
  const { addItem } = useCart();

  useEffect(() => {
    if (!unit.isLive || !isSupabaseConfigured() || !startDate || !endDate) {
      setIsConflict(false);
      return;
    }

    let cancelled = false;
    setCheckingAvail(true);
    const supabase = createClient();

    supabase
      .from("rental_bookings")
      .select("id")
      .eq("product_id", unit.id)
      .not("rental_status", "in", '("cancelled","deposit_refunded","deposit_forfeited")')
      .lte("start_date", endDate)
      .gte("end_date", startDate)
      .limit(1)
      .then(({ data }) => {
        if (cancelled) return;
        setIsConflict(Boolean(data && data.length > 0));
        setCheckingAvail(false);
      });

    return () => {
      cancelled = true;
    };
  }, [unit.id, unit.isLive, startDate, endDate]);

  const rawDays = Math.ceil(
    (new Date(endDate).getTime() - new Date(startDate).getTime()) /
      (1000 * 60 * 60 * 24)
  );
  const days = Math.max(1, Number.isFinite(rawDays) ? rawDays : 1);
  const rentalFee = days * unit.dailyRate;
  const deliveryFee = handover === "courier" ? 35000 : 0;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12">
      {/* Left Photo + Box Contents */}
      <div className="lg:col-span-6 flex flex-col gap-6">
        <div className="relative aspect-square rounded-md bg-surface-deep border border-outline overflow-hidden">
          <Image
            src={unit.image}
            alt={unit.title}
            fill
            priority
            sizes="(max-width: 1024px) 100vw, 50vw"
            unoptimized={unit.image.startsWith("http")}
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
            {unit.includedItems.map((inc) => (
              <li
                key={inc}
                className="flex items-center gap-2 text-sm text-on-surface-muted"
              >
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
          <span className="text-xs font-semibold uppercase tracking-wider text-on-surface-muted">
            Origin: {unit.originCity}
          </span>
          <h1 className="font-headline text-display-md-mobile lg:text-display-md uppercase text-on-surface">
            {unit.title}
          </h1>
          <div className="flex items-baseline gap-3">
            <span className="font-headline text-headline-lg text-on-surface tabular-nums">
              {formatRupiah(unit.dailyRate)}
            </span>
            <span className="text-sm text-on-surface-muted uppercase font-semibold">
              / day
            </span>
          </div>
          <p className="text-sm text-on-surface-muted leading-6">
            {unit.description}
          </p>
        </div>

        {/* Date Picker + Availability */}
        <div className="rounded-md bg-surface-container border border-outline p-5 flex flex-col gap-4">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-on-surface">
              <CalendarDays className="w-4 h-4 text-primary" />
              Select Rental Dates
            </span>
            <span
              className={cn(
                "px-2 py-0.5 rounded-sm text-xs font-semibold uppercase",
                isConflict
                  ? "bg-primary/20 text-primary border border-primary/50"
                  : "bg-success/20 text-green-400"
              )}
            >
              {checkingAvail
                ? "Checking..."
                : isConflict
                  ? "Dates Booked"
                  : `Available (${days} ${days === 1 ? "Day" : "Days"})`}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="flex flex-col gap-1 text-xs font-semibold uppercase text-on-surface-muted">
              Start Date
              <input
                type="date"
                value={startDate}
                min={todayStr}
                onChange={(e) => {
                  const rawStart = e.target.value;
                  const nextStart =
                    rawStart && rawStart < todayStr ? todayStr : rawStart;
                  setStartDate(nextStart);
                  if (nextStart) {
                    const nextMinEnd = addDays(nextStart, 1);
                    if (!endDate || endDate < nextMinEnd) {
                      setEndDate(nextMinEnd);
                    }
                  }
                }}
                className="rounded bg-surface border border-outline text-sm text-on-surface px-3 py-2 focus:border-secondary focus:ring-0"
              />
            </label>
            <label className="flex flex-col gap-1 text-xs font-semibold uppercase text-on-surface-muted">
              End Date
              <input
                type="date"
                value={endDate}
                min={addDays(startDate, 1)}
                onChange={(e) => {
                  const nextEnd = e.target.value;
                  const minEnd = addDays(startDate, 1);
                  setEndDate(nextEnd && nextEnd < minEnd ? minEnd : nextEnd);
                }}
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
              className={cn(
                "p-3.5 rounded-md border text-left cursor-pointer transition-colors",
                handover === "pickup"
                  ? "border-2 border-primary bg-surface-container-high"
                  : "border-outline bg-surface-container hover:border-outline-strong"
              )}
            >
              <p className="text-sm font-semibold text-on-surface">
                Pickup at TW Basecamp
              </p>
              <p className="text-xs text-on-surface-muted">
                {unit.originCity} • Free
              </p>
            </button>
            <button
              type="button"
              onClick={() => setHandover("courier")}
              className={cn(
                "p-3.5 rounded-md border text-left cursor-pointer transition-colors",
                handover === "courier"
                  ? "border-2 border-primary bg-surface-container-high"
                  : "border-outline bg-surface-container hover:border-outline-strong"
              )}
            >
              <p className="text-sm font-semibold text-on-surface">
                Instant Courier
              </p>
              <p className="text-xs text-on-surface-muted">
                Same City • Rp 35.000
              </p>
            </button>
          </div>
        </div>

        {/* Cost Breakdown */}
        <div className="rounded-md bg-surface-container border border-outline p-5 flex flex-col gap-3">
          <div className="flex items-center justify-between text-sm">
            <span className="text-on-surface-muted">
              Rental ({days} {days === 1 ? "day" : "days"} ×{" "}
              {formatRupiah(unit.dailyRate)})
            </span>
            <span className="text-on-surface tabular-nums">
              {formatRupiah(rentalFee)}
            </span>
          </div>
          <div className="flex items-center justify-between text-sm">
            <span className="inline-flex items-center gap-2 text-on-surface-muted">
              Security Deposit
              <span className="px-1.5 py-0.5 rounded-sm bg-secondary text-on-secondary text-[10px] font-bold uppercase">
                Required
              </span>
            </span>
            <span className="text-on-surface tabular-nums">
              {formatRupiah(unit.depositAmount)}
            </span>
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
              {formatRupiah(rentalFee + unit.depositAmount + deliveryFee)}
            </span>
          </div>
        </div>

        <button
          type="button"
          disabled={isConflict || startDate < todayStr}
          onClick={() =>
            addItem({
              id: `${unit.slug}-${startDate}-${endDate}`,
              slug: unit.slug,
              title: unit.title,
              seller: `TW Basecamp (${startDate} → ${endDate})`,
              price: unit.dailyRate,
              quantity: 1,
              image: unit.image,
              variant: `${days} Days Rental`,
              listingType: "rental",
              isRental: true,
              rentalDays: days,
              startDate,
              endDate,
              depositAmount: unit.depositAmount,
            })
          }
          className="w-full px-6 py-3.5 rounded bg-primary hover:bg-primary-hover disabled:opacity-50 disabled:cursor-not-allowed text-on-primary text-sm font-semibold uppercase tracking-wider transition-colors cursor-pointer"
        >
          {startDate < todayStr
            ? "Past Dates Unavailable"
            : isConflict
              ? "Selected Dates Unavailable"
              : "Book Rental"}
        </button>

        <p className="inline-flex items-start gap-2 text-xs text-on-surface-muted">
          <ShieldAlert className="w-4 h-4 text-primary shrink-0 mt-0.5" />
          Security deposit is 100% refundable after admin verifies the returned
          gear is complete and undamaged.
        </p>
      </div>
    </div>
  );
}

"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, ShieldAlert, X } from "lucide-react";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { Pagination } from "@/components/ui/pagination";
import {
  RentalCalendar,
  type RentalCalendarBooking,
} from "@/components/rentals/rental-calendar";
import { MARKETPLACE_ITEMS } from "@/data/mock-data";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { formatRupiah } from "@/lib/utils";
import type { Product } from "@/types/database";

const DEMO_RENTALS = MARKETPLACE_ITEMS.filter((i) => i.listingType === "rental");
const FALLBACK_IMAGE = DEMO_RENTALS[0]?.image ?? "";

interface RentalUnit {
  id: string;
  slug: string;
  title: string;
  price: number;
  depositAmount: number;
  image: string;
  description: string;
}

const RENTALS_PER_PAGE = 6;

const INITIAL_UNITS: RentalUnit[] = DEMO_RENTALS.map((item, idx) => ({
  id: `demo-rental-${idx + 1}`,
  slug: item.slug,
  title: item.title,
  price: item.price,
  depositAmount: item.depositAmount ?? 200000,
  image: item.image,
  description: item.description,
}));

function dateKeyFromToday(daysFromToday: number): string {
  const date = new Date();
  date.setHours(12, 0, 0, 0);
  date.setDate(date.getDate() + daysFromToday);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(
    date.getDate()
  ).padStart(2, "0")}`;
}

const DEMO_RENTAL_BOOKINGS: RentalCalendarBooking[] = [
  {
    id: "demo-booking-1",
    productId: "demo-rental-1",
    startDate: dateKeyFromToday(2),
    endDate: dateKeyFromToday(4),
  },
  {
    id: "demo-booking-2",
    productId: "demo-rental-1",
    startDate: dateKeyFromToday(9),
    endDate: dateKeyFromToday(10),
  },
];

export default function StreamerGearRentalPage() {
  const router = useRouter();
  const [units, setUnits] = useState<RentalUnit[]>(INITIAL_UNITS);
  const [bookings, setBookings] = useState<RentalCalendarBooking[]>(() =>
    isSupabaseConfigured() ? [] : DEMO_RENTAL_BOOKINGS
  );
  const [calendarError, setCalendarError] = useState(false);
  const [loading, setLoading] = useState(false);
  const [unitPage, setUnitPage] = useState(1);
  const [pickerDate, setPickerDate] = useState<string | null>(null);

  useEffect(() => {
    if (!isSupabaseConfigured()) return;
    setLoading(true);
    const supabase = createClient();
    supabase
      .from("products")
      .select("*")
      .eq("listing_type", "rental")
      .eq("moderation_status", "approved")
      .eq("is_active", true)
      .order("created_at", { ascending: false })
      .then(({ data }) => {
        if (data && data.length > 0) {
          const mapped: RentalUnit[] = (data as Product[]).map((p) => ({
            id: p.id,
            slug: p.slug,
            title: p.name,
            price: p.base_price,
            depositAmount: p.deposit_amount > 0 ? p.deposit_amount : 200000,
            image: p.images?.[0] || FALLBACK_IMAGE,
            description:
              p.description ||
              "Unit sewa gear streamer resmi Throttle Warriors siap pakai.",
          }));
          setUnits(mapped);
        }
        setLoading(false);
      });

    supabase
      .from("rental_booked_dates")
      .select("product_id, start_date, end_date")
      .order("start_date", { ascending: true })
      .then(({ data, error }) => {
        if (error) {
          setCalendarError(true);
          return;
        }
        setCalendarError(false);
        setBookings(
          ((data ?? []) as {
            product_id: string;
            start_date: string;
            end_date: string;
          }[]).map((row, index) => ({
            id: `${row.product_id}-${row.start_date}-${index}`,
            productId: row.product_id,
            startDate: row.start_date,
            endDate: row.end_date,
          }))
        );
      });
  }, []);

  const calendarUnits = useMemo(
    () => units.map((unit) => ({ id: unit.id, name: unit.title })),
    [units]
  );
  const calendarBookings = useMemo(() => {
    const unitIds = new Set(units.map((unit) => unit.id));
    return bookings.filter((booking) => unitIds.has(booking.productId));
  }, [bookings, units]);

  const totalPages = Math.max(1, Math.ceil(units.length / RENTALS_PER_PAGE));
  const safePage = Math.min(unitPage, totalPages);
  const paginatedUnits = units.slice(
    (safePage - 1) * RENTALS_PER_PAGE,
    safePage * RENTALS_PER_PAGE
  );

  return (
    <div className="min-h-screen flex flex-col bg-surface">
      <Navbar />

      <main className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-4 lg:px-6 py-6 sm:py-8 lg:py-12 flex flex-col gap-6 sm:gap-8">
        <div className="flex flex-col gap-4">
          <Link
            href="/shop"
            className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-on-surface-muted hover:text-on-surface w-fit"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Marketplace
          </Link>

          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-outline pb-6">
            <div className="flex flex-col gap-2">
              <span className="px-2.5 py-1 rounded-sm bg-primary/15 border border-primary/40 text-primary text-xs font-semibold uppercase tracking-wider w-fit">
                Streamer Gear Rental
              </span>
              <h1 className="font-headline text-display-md-mobile lg:text-display-md uppercase text-on-surface">
                Pilih Unit Sewa
              </h1>
              <p className="text-sm text-on-surface-muted max-w-2xl">
                Sewa perlengkapan FPV &amp; streaming resmi Throttle Warriors. Klik unit di bawah untuk melihat kelengkapan, cek jadwal ketersediaan, dan booking.
              </p>
            </div>

            <div className="inline-flex items-center gap-2 rounded bg-surface-container border border-outline px-3.5 py-2 text-xs text-on-surface-muted w-fit shrink-0">
              <ShieldAlert className="w-4 h-4 text-primary shrink-0" />
              <span>Wajib deposit jaminan (100% refundable)</span>
            </div>
          </div>
        </div>

        {/* Booked-dates calendar */}
        {calendarError ? (
          <div className="rounded-lg border border-outline bg-surface-container p-4 text-xs text-on-surface-muted">
            Kalender ketersediaan sedang tidak tersedia. Silakan coba muat ulang
            halaman nanti.
          </div>
        ) : (
          <RentalCalendar
            units={calendarUnits}
            bookings={calendarBookings}
            bookActionLabel="Booking Tanggal Ini"
            onBookDate={(date, productId) => {
              if (date < dateKeyFromToday(0)) return;
              if (productId) {
                const target = units.find((u) => u.id === productId);
                if (target) {
                  router.push(`/rentals/${target.slug}?start=${date}`);
                  return;
                }
              }
              if (units.length === 1) {
                router.push(`/rentals/${units[0].slug}?start=${date}`);
                return;
              }
              setPickerDate(date);
            }}
          />
        )}

        {/* All Rental Units Grid */}
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {Array.from({ length: 3 }).map((_, i) => (
              <div
                key={i}
                className="rounded-md bg-surface-container border border-outline overflow-hidden animate-pulse"
              >
                <div className="aspect-[4/3] bg-surface-deep" />
                <div className="p-4 flex flex-col gap-3">
                  <div className="h-5 w-3/4 rounded bg-surface-deep" />
                  <div className="h-4 w-full rounded bg-surface-deep" />
                  <div className="h-9 w-full rounded bg-surface-deep mt-2" />
                </div>
              </div>
            ))}
          </div>
        ) : paginatedUnits.length === 0 ? (
          <div className="rounded-md bg-surface-container border border-outline p-10 text-center flex flex-col items-center gap-2">
            <p className="font-headline text-headline-sm uppercase text-on-surface">
              Belum ada unit sewa tersedia
            </p>
            <p className="text-sm text-on-surface-muted">
              Silakan cek kembali nanti atau hubungi admin Throttle Warriors.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {paginatedUnits.map((unit) => (
              <Link
                key={unit.id}
                href={`/rentals/${unit.slug}`}
                className="group rounded-md bg-surface-container border border-outline hover:border-primary/60 overflow-hidden flex flex-col transition-colors"
              >
                <div className="relative aspect-[4/3] bg-surface-deep border-b border-outline overflow-hidden">
                  {unit.image && (
                    <Image
                      src={unit.image}
                      alt={unit.title}
                      fill
                      sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                      unoptimized={unit.image.startsWith("http")}
                      className="object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                  )}
                  <span className="absolute top-3 left-3 px-2 py-0.5 rounded-sm bg-primary text-on-primary text-[10px] font-semibold uppercase tracking-wider">
                    RENTAL
                  </span>
                </div>

                <div className="p-4 flex-1 flex flex-col gap-3">
                  <div className="flex flex-col gap-1">
                    <h2 className="font-headline text-headline-sm uppercase text-on-surface group-hover:text-primary transition-colors line-clamp-2">
                      {unit.title}
                    </h2>
                    <p className="text-xs text-on-surface-muted line-clamp-2 leading-5">
                      {unit.description}
                    </p>
                  </div>

                  <div className="mt-auto pt-3 border-t border-outline flex flex-col gap-3">
                    <div className="flex items-end justify-between gap-2">
                      <div>
                        <p className="text-[10px] font-semibold uppercase tracking-wider text-on-surface-muted">
                          Harga Sewa
                        </p>
                        <p className="font-headline text-headline-sm text-on-surface tabular-nums">
                          {formatRupiah(unit.price)}
                          <span className="font-body text-xs font-normal text-on-surface-muted">
                            {" "}
                            / hari
                          </span>
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-[10px] font-semibold uppercase tracking-wider text-on-surface-muted">
                          Deposit
                        </p>
                        <p className="text-xs font-semibold text-on-surface tabular-nums">
                          {formatRupiah(unit.depositAmount)}
                        </p>
                      </div>
                    </div>

                    <span className="w-full inline-flex items-center justify-center gap-1.5 rounded bg-surface-deep border border-outline-strong group-hover:bg-primary group-hover:border-primary group-hover:text-on-primary px-3 py-2 text-xs font-semibold uppercase tracking-wider text-on-surface transition-colors">
                      Lihat Detail &amp; Booking
                      <ArrowRight className="w-3.5 h-3.5" />
                    </span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}

        <Pagination
          currentPage={safePage}
          totalItems={units.length}
          pageSize={RENTALS_PER_PAGE}
          onPageChange={setUnitPage}
        />
      </main>

      {/* Unit Picker Modal when booking from calendar with "Semua Unit" selected */}
      {pickerDate && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="rental-picker-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs"
          onClick={(e) => {
            if (e.target === e.currentTarget) setPickerDate(null);
          }}
        >
          <div className="w-full max-w-md rounded-lg bg-surface-container border border-outline-strong shadow-2xl overflow-hidden flex flex-col max-h-[85vh]">
            <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-outline">
              <div>
                <h2
                  id="rental-picker-title"
                  className="font-headline text-base uppercase text-on-surface"
                >
                  Pilih Unit Sewa
                </h2>
                <p className="text-xs text-on-surface-muted tabular-nums">
                  Mulai tanggal {pickerDate}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPickerDate(null)}
                aria-label="Tutup pilihan unit"
                className="p-1.5 rounded border border-outline hover:border-outline-strong text-on-surface-muted hover:text-on-surface cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 flex flex-col gap-2 overflow-y-auto">
              {units.map((unit) => {
                const blocked = calendarBookings.some(
                  (b) =>
                    b.productId === unit.id &&
                    b.startDate <= pickerDate &&
                    b.endDate >= pickerDate
                );
                return (
                  <button
                    key={unit.id}
                    type="button"
                    disabled={blocked}
                    onClick={() => {
                      setPickerDate(null);
                      router.push(`/rentals/${unit.slug}?start=${pickerDate}`);
                    }}
                    className={`w-full p-3 rounded-md border text-left flex items-center justify-between gap-3 transition-colors ${
                      blocked
                        ? "border-outline bg-surface-deep opacity-55 cursor-not-allowed"
                        : "border-outline bg-surface hover:border-primary cursor-pointer"
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="relative w-12 h-12 rounded bg-surface-deep border border-outline overflow-hidden shrink-0">
                        {unit.image && (
                          <Image
                            src={unit.image}
                            alt={unit.title}
                            fill
                            sizes="48px"
                            unoptimized={unit.image.startsWith("http")}
                            className="object-cover"
                          />
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-on-surface truncate">
                          {unit.title}
                        </p>
                        <p className="text-xs text-on-surface-muted tabular-nums">
                          {formatRupiah(unit.price)} / hari
                        </p>
                      </div>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-sm text-[10px] font-bold uppercase shrink-0 ${
                        blocked
                          ? "bg-primary/20 text-primary"
                          : "bg-emerald-500/20 text-emerald-400"
                      }`}
                    >
                      {blocked ? "Booked" : "Pilih"}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      <Footer />
    </div>
  );
}

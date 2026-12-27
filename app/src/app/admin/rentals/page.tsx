"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useAuth } from "@/components/auth/auth-context";
import { AdminShell } from "@/components/admin/admin-sub-nav";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import {
  RentalCalendar,
  type RentalCalendarBooking,
} from "@/components/rentals/rental-calendar";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { cn, formatRupiah } from "@/lib/utils";
import type { RentalBooking, RentalStatus } from "@/types/database";

interface RentalRow {
  id: string;
  productId: string;
  gearName: string;
  renterCallsign: string;
  startDate: string;
  endDate: string;
  totalDays: number;
  dailyRate: number;
  depositAmount: number;
  status: RentalStatus;
  isLive?: boolean;
}

const DEMO_RENTALS: RentalRow[] = [
  {
    id: "r1",
    productId: "demo-r1",
    gearName: "Ground Station Streamer Pack #1",
    renterCallsign: "@ryuspeed",
    startDate: "2026-01-24",
    endDate: "2026-01-27",
    totalDays: 4,
    dailyRate: 150000,
    depositAmount: 200000,
    status: "reserved",
  },
  {
    id: "r2",
    productId: "demo-r2",
    gearName: "HDZero Diversity Capture Kit",
    renterCallsign: "@kestrelfpv",
    startDate: "2026-01-19",
    endDate: "2026-01-21",
    totalDays: 3,
    dailyRate: 180000,
    depositAmount: 250000,
    status: "picked_up",
  },
  {
    id: "r3",
    productId: "demo-r3",
    gearName: "4-Channel Analog DVR Race Pack",
    renterCallsign: "@vortexfpv",
    startDate: "2026-01-10",
    endDate: "2026-01-12",
    totalDays: 3,
    dailyRate: 180000,
    depositAmount: 200000,
    status: "deposit_refunded",
  },
];

const STATUS_OPTIONS: { value: RentalStatus; label: string }[] = [
  { value: "reserved", label: "Reserved" },
  { value: "picked_up", label: "Picked Up" },
  { value: "returned", label: "Returned" },
  { value: "deposit_refunded", label: "Deposit Refunded" },
  { value: "deposit_forfeited", label: "Deposit Forfeited" },
  { value: "cancelled", label: "Cancelled" },
];

export default function AdminRentalsPage() {
  const { profile, loading: authLoading } = useAuth();
  const isAdmin = profile?.role === "admin";

  const [rows, setRows] = useState<RentalRow[]>(DEMO_RENTALS);
  const [usingLiveData, setUsingLiveData] = useState(false);
  const [filter, setFilter] = useState<"all" | "active" | "completed">("all");
  const [toast, setToast] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setErrorMsg(null);
    setToast(msg);
    setTimeout(() => setToast((prev) => (prev === msg ? null : prev)), 2500);
  };

  const fetchRentals = useCallback(async () => {
    if (!isAdmin || !isSupabaseConfigured()) return;
    const supabase = createClient();
    const { data, error } = await supabase
      .from("rental_bookings")
      .select("*, products(name), public_pilots(callsign)")
      .order("start_date", { ascending: false });

    if (error || !data || data.length === 0) {
      setUsingLiveData(false);
      return;
    }

    const mapped: RentalRow[] = (
      data as (RentalBooking & {
        products?: { name: string } | null;
        public_pilots?: { callsign: string } | null;
      })[]
    ).map((r) => ({
      id: r.id,
      productId: r.product_id,
      gearName: r.products?.name || "Unit Rental",
      renterCallsign: r.public_pilots?.callsign ? `@${r.public_pilots.callsign}` : "Member",
      startDate: r.start_date,
      endDate: r.end_date,
      totalDays: r.total_days,
      dailyRate: r.daily_rate,
      depositAmount: r.deposit_amount,
      status: r.rental_status,
      isLive: true,
    }));

    setRows(mapped);
    setUsingLiveData(true);
  }, [isAdmin]);

  useEffect(() => {
    fetchRentals();
  }, [fetchRentals]);

  const handleStatusChange = async (row: RentalRow, nextStatus: RentalStatus) => {
    if (!row.isLive || !isAdmin || !isSupabaseConfigured()) {
      setRows((prev) =>
        prev.map((r) => (r.id === row.id ? { ...r, status: nextStatus } : r))
      );
      showToast("Status rental diperbarui (Demo)");
      return;
    }

    const supabase = createClient();
    const { error } = await supabase
      .from("rental_bookings")
      .update({ rental_status: nextStatus })
      .eq("id", row.id);

    if (error) {
      setErrorMsg(error.message);
      return;
    }

    setRows((prev) =>
      prev.map((r) => (r.id === row.id ? { ...r, status: nextStatus } : r))
    );
    showToast("Status rental diperbarui");
  };

  const filtered = rows.filter((r) => {
    const isActive = r.status === "reserved" || r.status === "picked_up" || r.status === "returned";
    if (filter === "active") return isActive;
    if (filter === "completed") return !isActive;
    return true;
  });

  const heldDeposit = rows
    .filter((r) => r.status === "reserved" || r.status === "picked_up" || r.status === "returned")
    .reduce((acc, r) => acc + r.depositAmount, 0);

  const calendarUnits = useMemo(() => {
    const map = new Map<string, string>();
    for (const row of rows) {
      if (!map.has(row.productId)) map.set(row.productId, row.gearName);
    }
    return Array.from(map, ([id, name]) => ({ id, name }));
  }, [rows]);

  const calendarBookings = useMemo<RentalCalendarBooking[]>(
    () =>
      rows.map((row) => ({
        id: row.id,
        productId: row.productId,
        startDate: row.startDate,
        endDate: row.endDate,
        status: row.status,
        renter: row.renterCallsign,
      })),
    [rows]
  );

  return (
    <div className="min-h-screen flex flex-col bg-surface">
      <Navbar />
      <AdminShell>
          {!authLoading && !isAdmin && isSupabaseConfigured() && (
            <div className="rounded-md bg-surface-container border border-primary/60 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <p className="text-sm text-on-surface">
                Mode preview aktif. Login sebagai <strong>admin</strong> untuk memperbarui status sewa &amp; pengembalian deposit di Supabase.
              </p>
              <Link href="/login?next=/admin/rentals" className="px-4 py-2 rounded bg-primary text-on-primary text-xs font-semibold uppercase tracking-wider shrink-0 w-fit">
                Login Admin
              </Link>
            </div>
          )}

          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-outline pb-6">
            <div className="flex flex-col gap-1">
              <span className="px-2 py-0.5 rounded-sm bg-surface-container border border-outline text-[11px] font-semibold uppercase tracking-wider text-on-surface-muted w-fit">
                {usingLiveData ? "Supabase Live" : "Demo Data"}
              </span>
              <h1 className="font-headline text-headline-lg-mobile lg:text-headline-lg uppercase text-on-surface">
                STREAMER RENTAL &amp; DEPOSIT
              </h1>
              <p className="font-body text-body-md text-on-surface-muted">
                Pantau jadwal sewa, serah terima unit, serta verifikasi pengembalian deposit wajib.
              </p>
            </div>
            {toast && (
              <span className="px-3 py-1.5 rounded-sm bg-secondary text-on-secondary font-label text-label-sm uppercase">
                {toast}
              </span>
            )}
          </div>

          {errorMsg && (
            <div role="alert" className="p-3 rounded bg-surface-container border border-primary/60 text-xs text-primary">
              {errorMsg}
            </div>
          )}

          <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="bg-surface-container border border-outline rounded-lg p-5">
              <p className="font-label text-label-sm uppercase text-on-surface-muted">Total Bookings</p>
              <p className="font-headline text-headline-lg tabular-nums mt-1">{rows.length}</p>
            </div>
            <div className="bg-surface-container border border-primary/60 rounded-lg p-5">
              <p className="font-label text-label-sm uppercase text-primary">Deposit Ditahan</p>
              <p className="font-headline text-headline-lg tabular-nums mt-1">{formatRupiah(heldDeposit)}</p>
            </div>
            <div className="bg-surface-container border border-outline rounded-lg p-5 col-span-2 lg:col-span-1">
              <p className="font-label text-label-sm uppercase text-on-surface-muted">Unit Sedang Disewa</p>
              <p className="font-headline text-headline-lg tabular-nums mt-1">
                {rows.filter((r) => r.status === "picked_up").length}
              </p>
            </div>
          </div>

          <RentalCalendar
            units={calendarUnits}
            bookings={calendarBookings}
            title="KALENDER JADWAL SEWA"
            description="Tanggal merah berarti unit sudah dibooking. Klik tanggal untuk melihat penyewa dan status booking-nya."
            showRenter
            showStatus
          />

          <div className="flex flex-wrap gap-2">
            {(["all", "active", "completed"] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFilter(f)}
                className={cn(
                  "px-4 py-1.5 rounded-sm font-label text-label-md uppercase tracking-wider cursor-pointer",
                  filter === f
                    ? "bg-primary text-on-primary"
                    : "bg-surface-container border border-outline text-on-surface-muted"
                )}
              >
                {f === "all" ? "Semua" : f === "active" ? "Aktif" : "Selesai / Refund"}
              </button>
            ))}
          </div>

          <div className="bg-surface-container border border-outline rounded-lg overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-outline bg-surface-container-high">
                  <th className="px-6 py-4 font-label text-label-sm uppercase text-on-surface-muted">Unit &amp; Penyewa</th>
                  <th className="px-4 py-4 font-label text-label-sm uppercase text-on-surface-muted">Periode</th>
                  <th className="px-4 py-4 font-label text-label-sm uppercase text-on-surface-muted">Biaya Sewa</th>
                  <th className="px-4 py-4 font-label text-label-sm uppercase text-on-surface-muted">Deposit Wajib</th>
                  <th className="px-6 py-4 font-label text-label-sm uppercase text-on-surface-muted text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline">
                {filtered.map((r) => (
                  <tr key={r.id} className="hover:bg-surface-container-high/50">
                    <td className="px-6 py-4">
                      <p className="font-title text-title-md text-on-surface">{r.gearName}</p>
                      <p className="text-xs text-on-surface-muted">{r.renterCallsign}</p>
                    </td>
                    <td className="px-4 py-4 text-sm text-on-surface-muted tabular-nums whitespace-nowrap">
                      {r.startDate} → {r.endDate} ({r.totalDays}h)
                    </td>
                    <td className="px-4 py-4 text-sm tabular-nums whitespace-nowrap">
                      {formatRupiah(r.dailyRate * r.totalDays)}
                    </td>
                    <td className="px-4 py-4 text-sm font-semibold text-primary tabular-nums whitespace-nowrap">
                      {formatRupiah(r.depositAmount)}
                    </td>
                    <td className="px-6 py-4 text-right">
                      <select
                        aria-label={`Status sewa ${r.gearName}`}
                        value={r.status}
                        onChange={(e) => handleStatusChange(r, e.target.value as RentalStatus)}
                        className="rounded bg-surface-deep border border-outline-strong text-xs font-semibold uppercase px-3 py-2 text-on-surface"
                      >
                        {STATUS_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
      </AdminShell>

      <Footer />
    </div>
  );
}

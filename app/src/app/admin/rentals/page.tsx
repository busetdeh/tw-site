"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Loader2, Plus, X } from "lucide-react";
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

function getTodayDateKey(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(
    now.getDate()
  ).padStart(2, "0")}`;
}

function addDays(dateStr: string, count: number): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  if (!y || !m || !d) return dateStr;
  const dt = new Date(Date.UTC(y, m - 1, d + count));
  return dt.toISOString().slice(0, 10);
}

interface RentalProductOption {
  id: string;
  name: string;
  dailyRate: number;
  depositAmount: number;
}

interface PilotOption {
  id: string;
  callsign: string;
  fullName: string;
}

export default function AdminRentalsPage() {
  const { user, profile, loading: authLoading } = useAuth();
  const isAdmin = profile?.role === "admin";

  const [rows, setRows] = useState<RentalRow[]>(DEMO_RENTALS);
  const [rentalProducts, setRentalProducts] = useState<RentalProductOption[]>([]);
  const [pilots, setPilots] = useState<PilotOption[]>([]);
  const [usingLiveData, setUsingLiveData] = useState(false);
  const [filter, setFilter] = useState<"all" | "active" | "completed">("all");
  const [toast, setToast] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Create Booking Modal state
  const [bookingModalOpen, setBookingModalOpen] = useState(false);
  const [savingBooking, setSavingBooking] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);
  const [formProductId, setFormProductId] = useState("");
  const [formRenterId, setFormRenterId] = useState("");
  const [formStartDate, setFormStartDate] = useState("");
  const [formEndDate, setFormEndDate] = useState("");
  const [formDailyRate, setFormDailyRate] = useState(0);
  const [formDeposit, setFormDeposit] = useState(200000);
  const [formStatus, setFormStatus] = useState<RentalStatus>("reserved");
  const [formNotes, setFormNotes] = useState("");

  const showToast = (msg: string) => {
    setErrorMsg(null);
    setToast(msg);
    setTimeout(() => setToast((prev) => (prev === msg ? null : prev)), 2500);
  };

  const fetchRentals = useCallback(async () => {
    if (!isAdmin || !isSupabaseConfigured()) return;
    const supabase = createClient();
    const [bookingsRes, productsRes, pilotsRes] = await Promise.all([
      supabase
        .from("rental_bookings")
        .select("*, products(name), public_pilots(callsign)")
        .order("start_date", { ascending: false }),
      supabase
        .from("products")
        .select("id, name, base_price, deposit_amount")
        .eq("listing_type", "rental")
        .order("name", { ascending: true }),
      supabase
        .from("public_pilots")
        .select("id, callsign, full_name")
        .order("callsign", { ascending: true }),
    ]);

    if (productsRes.data) {
      setRentalProducts(
        (
          productsRes.data as {
            id: string;
            name: string;
            base_price: number;
            deposit_amount: number;
          }[]
        ).map((p) => ({
          id: p.id,
          name: p.name,
          dailyRate: p.base_price,
          depositAmount: p.deposit_amount > 0 ? p.deposit_amount : 200000,
        }))
      );
    }

    if (pilotsRes.data) {
      setPilots(
        (
          pilotsRes.data as {
            id: string;
            callsign: string;
            full_name: string | null;
          }[]
        ).map((p) => ({
          id: p.id,
          callsign: p.callsign,
          fullName: p.full_name || p.callsign,
        }))
      );
    }

    if (bookingsRes.error) {
      setUsingLiveData(false);
      return;
    }

    const mapped: RentalRow[] = (
      (bookingsRes.data ?? []) as (RentalBooking & {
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
    if (
      nextStatus === "picked_up" ||
      nextStatus === "returned" ||
      nextStatus === "deposit_refunded" ||
      nextStatus === "deposit_forfeited"
    ) {
      fetch("/api/notifications/order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          event: "rental_status",
          bookingId: row.id,
          rentalStatus: nextStatus,
        }),
      }).catch(() => {});
    }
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
    for (const p of rentalProducts) {
      map.set(p.id, p.name);
    }
    for (const row of rows) {
      if (!map.has(row.productId)) map.set(row.productId, row.gearName);
    }
    return Array.from(map, ([id, name]) => ({ id, name }));
  }, [rows, rentalProducts]);

  const openCreateBookingModal = (date: string, productId: string | null) => {
    const todayStr = getTodayDateKey();
    const fallbackStart =
      date && date >= todayStr ? date : todayStr;
    const selectedProd =
      rentalProducts.find((p) => p.id === productId) ?? rentalProducts[0] ?? null;
    setFormProductId(selectedProd?.id || productId || calendarUnits[0]?.id || "");
    setFormRenterId(pilots[0]?.id || user?.id || "");
    setFormStartDate(fallbackStart);
    setFormEndDate(addDays(fallbackStart, 1));
    setFormDailyRate(selectedProd?.dailyRate ?? 150000);
    setFormDeposit(selectedProd?.depositAmount ?? 200000);
    setFormStatus("reserved");
    setFormNotes("");
    setModalError(null);
    setBookingModalOpen(true);
  };

  const handleCreateBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formProductId || !formStartDate || !formEndDate) {
      setModalError("Unit rental, start date, dan end date wajib diisi.");
      return;
    }
    if (formStartDate < getTodayDateKey()) {
      setModalError("Start date tidak boleh tanggal yang sudah lewat.");
      return;
    }
    const minEnd = addDays(formStartDate, 1);
    if (formEndDate < minEnd) {
      setModalError("End date minimal 1 hari setelah start date.");
      return;
    }

    if (!isAdmin || !isSupabaseConfigured()) {
      const prod = calendarUnits.find((u) => u.id === formProductId);
      const startMs = new Date(formStartDate).getTime();
      const endMs = new Date(formEndDate).getTime();
      const days = Math.max(1, Math.ceil((endMs - startMs) / 86_400_000));
      setRows((prev) => [
        {
          id: `demo-${Date.now()}`,
          productId: formProductId,
          gearName: prod?.name || "Unit Rental",
          renterCallsign: "@admin",
          startDate: formStartDate,
          endDate: formEndDate,
          totalDays: days,
          dailyRate: formDailyRate,
          depositAmount: formDeposit,
          status: formStatus,
        },
        ...prev,
      ]);
      setBookingModalOpen(false);
      showToast("Booking ditambahkan (Demo)");
      return;
    }

    setSavingBooking(true);
    setModalError(null);
    const supabase = createClient();
    const { error } = await supabase.from("rental_bookings").insert({
      product_id: formProductId,
      renter_id: formRenterId || user?.id,
      sub_order_id: null,
      start_date: formStartDate,
      end_date: formEndDate,
      daily_rate: Math.max(0, Number(formDailyRate) || 0),
      deposit_amount: Math.max(0, Number(formDeposit) || 0),
      rental_status: formStatus,
      notes: formNotes.trim() || "Manual booking oleh admin",
    });
    setSavingBooking(false);

    if (error) {
      setModalError(error.message);
      return;
    }

    setBookingModalOpen(false);
    showToast("Booking baru berhasil ditambahkan ke kalender!");
    fetchRentals();
  };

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
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => openCreateBookingModal("", null)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded bg-primary hover:bg-primary-hover text-on-primary text-xs font-semibold uppercase tracking-wider cursor-pointer transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                Tambah Booking
              </button>
              {toast && (
                <span className="px-3 py-1.5 rounded-sm bg-secondary text-on-secondary font-label text-label-sm uppercase">
                  {toast}
                </span>
              )}
            </div>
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
            description="Tanggal merah berarti unit sudah dibooking. Klik tanggal untuk melihat detail atau menambahkan booking baru."
            showRenter
            showStatus
            bookActionLabel="Tambah Booking di Tanggal Ini"
            onBookDate={(date, productId) =>
              openCreateBookingModal(date, productId)
            }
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

      {/* Admin Create Booking Modal */}
      {bookingModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="admin-booking-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs"
          onClick={(e) => {
            if (e.target === e.currentTarget && !savingBooking) {
              setBookingModalOpen(false);
            }
          }}
        >
          <form
            onSubmit={handleCreateBooking}
            className="w-full max-w-md rounded-lg bg-surface-container border border-outline-strong shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
          >
            <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-outline">
              <h2
                id="admin-booking-modal-title"
                className="font-headline text-base uppercase text-on-surface"
              >
                Tambah Booking Rental
              </h2>
              <button
                type="button"
                disabled={savingBooking}
                onClick={() => setBookingModalOpen(false)}
                aria-label="Tutup form booking"
                className="p-1.5 rounded border border-outline hover:border-outline-strong text-on-surface-muted hover:text-on-surface cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 flex flex-col gap-3.5 overflow-y-auto">
              {modalError && (
                <div
                  role="alert"
                  className="p-2.5 rounded bg-primary/15 border border-primary/50 text-xs text-primary"
                >
                  {modalError}
                </div>
              )}

              <label className="flex flex-col gap-1 text-xs font-semibold uppercase text-on-surface-muted">
                Unit Rental
                <select
                  required
                  value={formProductId}
                  onChange={(e) => {
                    const id = e.target.value;
                    setFormProductId(id);
                    const found = rentalProducts.find((p) => p.id === id);
                    if (found) {
                      setFormDailyRate(found.dailyRate);
                      setFormDeposit(found.depositAmount);
                    }
                  }}
                  className="rounded bg-surface-deep border border-outline text-sm text-on-surface px-3 py-2 focus:border-secondary focus:ring-0"
                >
                  {calendarUnits.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name}
                    </option>
                  ))}
                </select>
              </label>

              {pilots.length > 0 && (
                <label className="flex flex-col gap-1 text-xs font-semibold uppercase text-on-surface-muted">
                  Penyewa (Pilot)
                  <select
                    required
                    value={formRenterId}
                    onChange={(e) => setFormRenterId(e.target.value)}
                    className="rounded bg-surface-deep border border-outline text-sm text-on-surface px-3 py-2 focus:border-secondary focus:ring-0"
                  >
                    {pilots.map((p) => (
                      <option key={p.id} value={p.id}>
                        @{p.callsign} — {p.fullName}
                      </option>
                    ))}
                  </select>
                </label>
              )}

              <div className="grid grid-cols-2 gap-3">
                <label className="flex flex-col gap-1 text-xs font-semibold uppercase text-on-surface-muted">
                  Start Date
                  <input
                    type="date"
                    required
                    value={formStartDate}
                    min={getTodayDateKey()}
                    onChange={(e) => {
                      const todayStr = getTodayDateKey();
                      const rawStart = e.target.value;
                      const nextStart =
                        rawStart && rawStart < todayStr ? todayStr : rawStart;
                      setFormStartDate(nextStart);
                      if (nextStart) {
                        const minEnd = addDays(nextStart, 1);
                        if (!formEndDate || formEndDate < minEnd) {
                          setFormEndDate(minEnd);
                        }
                      }
                    }}
                    className="rounded bg-surface-deep border border-outline text-sm text-on-surface px-3 py-2 focus:border-secondary focus:ring-0"
                  />
                </label>
                <label className="flex flex-col gap-1 text-xs font-semibold uppercase text-on-surface-muted">
                  End Date
                  <input
                    type="date"
                    required
                    value={formEndDate}
                    min={addDays(formStartDate, 1)}
                    onChange={(e) => {
                      const nextEnd = e.target.value;
                      const minEnd = addDays(formStartDate, 1);
                      setFormEndDate(nextEnd && nextEnd < minEnd ? minEnd : nextEnd);
                    }}
                    className="rounded bg-surface-deep border border-outline text-sm text-on-surface px-3 py-2 focus:border-secondary focus:ring-0"
                  />
                </label>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <label className="flex flex-col gap-1 text-xs font-semibold uppercase text-on-surface-muted">
                  Harga / Hari (Rp)
                  <input
                    type="number"
                    min={0}
                    value={formDailyRate}
                    onChange={(e) => setFormDailyRate(Number(e.target.value))}
                    className="rounded bg-surface-deep border border-outline text-sm text-on-surface px-3 py-2 tabular-nums focus:border-secondary focus:ring-0"
                  />
                </label>
                <label className="flex flex-col gap-1 text-xs font-semibold uppercase text-on-surface-muted">
                  Deposit (Rp)
                  <input
                    type="number"
                    min={0}
                    value={formDeposit}
                    onChange={(e) => setFormDeposit(Number(e.target.value))}
                    className="rounded bg-surface-deep border border-outline text-sm text-on-surface px-3 py-2 tabular-nums focus:border-secondary focus:ring-0"
                  />
                </label>
              </div>

              <label className="flex flex-col gap-1 text-xs font-semibold uppercase text-on-surface-muted">
                Status Awal
                <select
                  value={formStatus}
                  onChange={(e) => setFormStatus(e.target.value as RentalStatus)}
                  className="rounded bg-surface-deep border border-outline text-sm text-on-surface px-3 py-2 focus:border-secondary focus:ring-0"
                >
                  <option value="reserved">Reserved</option>
                  <option value="picked_up">Picked Up</option>
                </select>
              </label>

              <label className="flex flex-col gap-1 text-xs font-semibold uppercase text-on-surface-muted">
                Catatan (Opsional)
                <input
                  type="text"
                  value={formNotes}
                  onChange={(e) => setFormNotes(e.target.value)}
                  placeholder="cth: Booking via WA / Event TW"
                  className="rounded bg-surface-deep border border-outline text-sm text-on-surface px-3 py-2 focus:border-secondary focus:ring-0"
                />
              </label>
            </div>

            <div className="px-5 py-3.5 border-t border-outline bg-surface-deep flex items-center justify-end gap-2">
              <button
                type="button"
                disabled={savingBooking}
                onClick={() => setBookingModalOpen(false)}
                className="px-3.5 py-2 rounded border border-outline-strong text-xs font-semibold uppercase text-on-surface cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={savingBooking}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded bg-primary hover:bg-primary-hover text-on-primary text-xs font-semibold uppercase tracking-wider cursor-pointer disabled:opacity-60"
              >
                {savingBooking && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Simpan Booking
              </button>
            </div>
          </form>
        </div>
      )}

      <Footer />
    </div>
  );
}

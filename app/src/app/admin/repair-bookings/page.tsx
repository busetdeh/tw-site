"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Loader2, RefreshCw, Wrench } from "lucide-react";
import { useAuth } from "@/components/auth/auth-context";
import { AdminShell } from "@/components/admin/admin-sub-nav";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { Pagination } from "@/components/ui/pagination";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { cn, formatRupiah } from "@/lib/utils";
import type { RepairBooking } from "@/types/database";

interface BookingRow {
  id: string;
  bookingCode: string;
  pilotLabel: string;
  serviceType: string;
  issueNotes: string;
  scheduledAt: string;
  estimatedFee: number;
  status: RepairBooking["status"];
  isLive?: boolean;
}

const STATUS_OPTIONS: { value: RepairBooking["status"]; label: string }[] = [
  { value: "booked", label: "Booked" },
  { value: "in_progress", label: "In Progress" },
  { value: "done", label: "Done" },
  { value: "cancelled", label: "Cancelled" },
];

const REPAIRS_PER_PAGE = 10;

export default function AdminRepairBookingsPage() {
  const { profile, loading: authLoading } = useAuth();
  const isAdmin = profile?.role === "admin";

  const [rows, setRows] = useState<BookingRow[]>([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(REPAIRS_PER_PAGE);
  const [usingLiveData, setUsingLiveData] = useState(false);
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setErrorMsg(null);
    setToast(msg);
    setTimeout(() => setToast((prev) => (prev === msg ? null : prev)), 2500);
  };

  const fetchBookings = useCallback(async () => {
    if (!isSupabaseConfigured() || !isAdmin) return;
    setLoading(true);
    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("repair_bookings")
        .select("*")
        .order("scheduled_at", { ascending: true });
      if (error) {
        setUsingLiveData(false);
        return;
      }

      const list = (data ?? []) as RepairBooking[];
      const pilotIds = Array.from(new Set(list.map((b) => b.pilot_id)));
      const pilotMap = new Map<string, string>();
      if (pilotIds.length > 0) {
        const { data: pilots } = await supabase
          .from("public_pilots")
          .select("id, callsign")
          .in("id", pilotIds);
        for (const p of (pilots ?? []) as { id: string; callsign: string }[]) {
          pilotMap.set(p.id, `@${p.callsign}`);
        }
      }

      setRows(
        list.map((b) => ({
          id: b.id,
          bookingCode: b.booking_code,
          pilotLabel: pilotMap.get(b.pilot_id) || "Member",
          serviceType: b.service_type,
          issueNotes: b.issue_notes || "—",
          scheduledAt: b.scheduled_at,
          estimatedFee: b.estimated_fee,
          status: b.status,
          isLive: true,
        }))
      );
      setUsingLiveData(true);
    } finally {
      setLoading(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    fetchBookings();
  }, [fetchBookings]);

  const handleStatusChange = async (
    row: BookingRow,
    nextStatus: RepairBooking["status"]
  ) => {
    if (!row.isLive || !isAdmin || !isSupabaseConfigured()) {
      setErrorMsg("Login sebagai admin dengan Supabase aktif untuk memperbarui status booking.");
      return;
    }

    setBusyId(row.id);
    const supabase = createClient();
    const { error } = await supabase
      .from("repair_bookings")
      .update({ status: nextStatus })
      .eq("id", row.id);
    setBusyId(null);
    if (error) {
      setErrorMsg(error.message);
      return;
    }
    setRows((prev) =>
      prev.map((item) =>
        item.id === row.id ? { ...item, status: nextStatus } : item
      )
    );
    fetch("/api/notifications/event", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        event: "repair_booking",
        bookingId: row.id,
        status: nextStatus,
      }),
    }).catch(() => {});
    showToast(`Status ${row.bookingCode} diubah ke ${nextStatus.replace("_", " ")}`);
  };

  return (
    <div className="min-h-screen flex flex-col bg-surface">
      <Navbar />
      <AdminShell>
        {!authLoading && !isAdmin && isSupabaseConfigured() && (
          <div className="rounded-md bg-surface-container border border-primary/60 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-sm text-on-surface">
              Mode preview aktif. Login sebagai <strong>admin</strong> untuk mengelola antrean bengkel &amp; tuning.
            </p>
            <Link
              href="/login?next=/admin/repair-bookings"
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
                {usingLiveData ? "Supabase Live" : "Menunggu Data"}
              </span>
              {isSupabaseConfigured() && isAdmin && (
                <button
                  type="button"
                  onClick={fetchBookings}
                  disabled={loading}
                  className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-sm bg-surface-container border border-outline text-[11px] font-semibold uppercase text-on-surface-muted hover:text-on-surface cursor-pointer"
                >
                  <RefreshCw className={cn("w-3 h-3", loading && "animate-spin")} />
                  Refresh
                </button>
              )}
            </div>
            <h1 className="font-headline text-headline-lg-mobile lg:text-headline-lg uppercase text-on-surface">
              REPAIR &amp; TUNING BOOKINGS
            </h1>
            <p className="text-sm text-on-surface-muted">
              Antrean servis, perakitan, dan Blackbox PID tuning di TW Basecamp.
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

        <section className="rounded-lg bg-surface-container border border-outline p-5 overflow-x-auto">
          {loading && rows.length === 0 ? (
            <div className="py-10 flex items-center justify-center gap-2 text-sm text-on-surface-muted">
              <Loader2 className="w-4 h-4 animate-spin" /> Memuat antrean servis...
            </div>
          ) : rows.length === 0 ? (
            <div className="py-10 text-center text-sm text-on-surface-muted flex flex-col items-center gap-2">
              <Wrench className="w-6 h-6 text-on-surface-muted" />
              Belum ada booking servis saat ini.
            </div>
          ) : (
            <table className="w-full text-sm text-left min-w-[680px]">
              <thead className="text-xs uppercase text-on-surface-muted border-b border-outline">
                <tr>
                  <th className="py-2.5 pr-4">Kode</th>
                  <th className="py-2.5 pr-4">Pilot</th>
                  <th className="py-2.5 pr-4">Layanan &amp; Keluhan</th>
                  <th className="py-2.5 pr-4">Jadwal</th>
                  <th className="py-2.5 pr-4">Estimasi</th>
                  <th className="py-2.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline">
                {rows
                  .slice(
                    (Math.min(currentPage, Math.max(1, Math.ceil(rows.length / pageSize))) - 1) *
                      pageSize,
                    Math.min(currentPage, Math.max(1, Math.ceil(rows.length / pageSize))) *
                      pageSize
                  )
                  .map((row) => (
                  <tr key={row.id} className="align-top">
                    <td className="py-3 pr-4 font-mono text-xs text-on-surface whitespace-nowrap">
                      {row.bookingCode}
                    </td>
                    <td className="py-3 pr-4 font-semibold text-on-surface">
                      {row.pilotLabel}
                    </td>
                    <td className="py-3 pr-4">
                      <p className="font-medium text-on-surface">{row.serviceType}</p>
                      <p className="text-xs text-on-surface-muted">{row.issueNotes}</p>
                    </td>
                    <td className="py-3 pr-4 text-xs text-on-surface-muted whitespace-nowrap">
                      {new Date(row.scheduledAt).toLocaleString("id-ID", {
                        day: "2-digit",
                        month: "short",
                        year: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </td>
                    <td className="py-3 pr-4 tabular-nums whitespace-nowrap">
                      {formatRupiah(row.estimatedFee)}
                    </td>
                    <td className="py-3">
                      <select
                        value={row.status}
                        disabled={busyId === row.id}
                        onChange={(e) =>
                          handleStatusChange(
                            row,
                            e.target.value as RepairBooking["status"]
                          )
                        }
                        className="rounded bg-surface-deep border border-outline text-xs font-semibold uppercase px-2.5 py-1.5 text-on-surface"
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
          )}
        </section>
        <Pagination
          currentPage={Math.min(
            currentPage,
            Math.max(1, Math.ceil(rows.length / pageSize))
          )}
          totalItems={rows.length}
          pageSize={pageSize}
          onPageChange={setCurrentPage}
          onPageSizeChange={setPageSize}
          className="pt-2"
        />
      </AdminShell>
      <Footer />
    </div>
  );
}

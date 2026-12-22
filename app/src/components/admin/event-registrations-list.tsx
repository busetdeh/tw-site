"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { CheckCircle2, Loader2, RefreshCw, Search } from "lucide-react";
import { useAuth } from "@/components/auth/auth-context";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { cn, formatRupiah } from "@/lib/utils";
import { EventQrScanner } from "@/components/admin/event-qr-scanner";
import type { SimpleEventOption } from "@/components/admin/event-registration-forms-manager";

interface EventRegistrationRow {
  id: string;
  eventId: string;
  eventTitle: string;
  pilotId: string;
  pilotCallsign: string;
  pilotName: string;
  pilotWhatsapp: string | null;
  vtxSystem: string | null;
  qrCodeRef: string;
  amountPaid: number;
  paymentMethod: string | null;
  paymentStatus: "free" | "pending" | "paid" | "rejected";
  customAnswers: Record<string, unknown>;
  checkedInAt: string | null;
  createdAt: string;
  isLive?: boolean;
}

const DEMO_REGISTRATIONS: EventRegistrationRow[] = [
  {
    id: "reg-demo-1",
    eventId: "evt-1",
    eventTitle: "TW Night Series Round 2",
    pilotId: "p-1",
    pilotCallsign: "@VORTEXFPV",
    pilotName: "Raka Pratama",
    pilotWhatsapp: "0812-8800-4411",
    vtxSystem: "DJI O3 / O4",
    qrCodeRef: "TW-EVT-8F21A9C0",
    amountPaid: 150000,
    paymentMethod: "qris",
    paymentStatus: "paid",
    customAnswers: { "Kelas Lomba": '5" Spec Class' },
    checkedInAt: "2026-02-14T10:42:00.000Z",
    createdAt: "2026-02-10T09:15:00.000Z",
  },
  {
    id: "reg-demo-2",
    eventId: "evt-1",
    eventTitle: "TW Night Series Round 2",
    pilotId: "p-2",
    pilotCallsign: "@KESTREL_ID",
    pilotName: "Dina Wijaya",
    pilotWhatsapp: "0813-5520-9912",
    vtxSystem: "HDZero",
    qrCodeRef: "TW-EVT-3D09B1E4",
    amountPaid: 150000,
    paymentMethod: "transfer",
    paymentStatus: "pending",
    customAnswers: { "Kelas Lomba": "Micro Whoop Open" },
    checkedInAt: null,
    createdAt: "2026-02-11T14:22:00.000Z",
  },
  {
    id: "reg-demo-3",
    eventId: "evt-2",
    eventTitle: "Bandung Weekend Fun Fly",
    pilotId: "p-3",
    pilotCallsign: "@BANDO_GHOSTRIDER",
    pilotName: "Fajar Nugroho",
    pilotWhatsapp: "0857-2211-3344",
    vtxSystem: "Walksnail Avatar",
    qrCodeRef: "TW-EVT-7C45E2A1",
    amountPaid: 0,
    paymentMethod: null,
    paymentStatus: "free",
    customAnswers: {},
    checkedInAt: null,
    createdAt: "2026-02-12T08:00:00.000Z",
  },
];

function formatDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function EventRegistrationsList({
  events,
}: {
  events: SimpleEventOption[];
}) {
  const { profile } = useAuth();
  const isAdmin = profile?.role === "admin";

  const [rows, setRows] = useState<EventRegistrationRow[]>(DEMO_REGISTRATIONS);
  const [usingLiveData, setUsingLiveData] = useState(false);
  const [loading, setLoading] = useState(false);
  const [eventFilter, setEventFilter] = useState<string>("all");
  const [paymentFilter, setPaymentFilter] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setErrorMsg(null);
    setToast(msg);
    setTimeout(() => setToast((prev) => (prev === msg ? null : prev)), 2500);
  };

  const fetchRegistrations = useCallback(async () => {
    if (!isSupabaseConfigured()) return;
    setLoading(true);
    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("event_registrations")
        .select("*")
        .order("created_at", { ascending: false });

      if (error) {
        setUsingLiveData(false);
        return;
      }

      if (!data || data.length === 0) {
        setUsingLiveData(true);
        setRows([]);
        return;
      }

      const eventIds = Array.from(
        new Set(data.map((r) => String(r.event_id)).filter(Boolean))
      );
      const pilotIds = Array.from(
        new Set(data.map((r) => String(r.pilot_id)).filter(Boolean))
      );

      const eventTitleMap = new Map<string, string>();
      for (const ev of events) {
        eventTitleMap.set(ev.id, ev.title);
      }

      if (eventIds.length > 0) {
        const { data: evData } = await supabase
          .from("events")
          .select("id, title")
          .in("id", eventIds);
        for (const ev of (evData ?? []) as { id: string; title: string }[]) {
          eventTitleMap.set(ev.id, ev.title);
        }
      }

      const pilotMap = new Map<
        string,
        { callsign: string; full_name: string | null; whatsapp: string | null }
      >();
      if (pilotIds.length > 0) {
        const { data: pData } = await supabase
          .from("profiles")
          .select("id, callsign, full_name, whatsapp")
          .in("id", pilotIds);
        for (const p of (pData ?? []) as {
          id: string;
          callsign: string;
          full_name: string | null;
          whatsapp: string | null;
        }[]) {
          pilotMap.set(p.id, {
            callsign: p.callsign,
            full_name: p.full_name,
            whatsapp: p.whatsapp,
          });
        }
      }

      const mapped: EventRegistrationRow[] = data.map((r) => {
        const pilot = pilotMap.get(String(r.pilot_id));
        const rawStatus = String(r.payment_status ?? "free");
        const paymentStatus: EventRegistrationRow["paymentStatus"] =
          rawStatus === "paid" ||
          rawStatus === "pending" ||
          rawStatus === "rejected"
            ? rawStatus
            : "free";
        const answers =
          r.custom_answers && typeof r.custom_answers === "object"
            ? (r.custom_answers as Record<string, unknown>)
            : {};

        return {
          id: String(r.id),
          eventId: String(r.event_id),
          eventTitle: eventTitleMap.get(String(r.event_id)) || "Event",
          pilotId: String(r.pilot_id),
          pilotCallsign: pilot?.callsign ? `@${pilot.callsign.toUpperCase()}` : "Pilot",
          pilotName: pilot?.full_name || "—",
          pilotWhatsapp: pilot?.whatsapp ?? null,
          vtxSystem: r.vtx_system ? String(r.vtx_system) : null,
          qrCodeRef: String(r.qr_code_ref ?? r.id),
          amountPaid: Number(r.amount_paid ?? 0),
          paymentMethod: r.payment_method ? String(r.payment_method) : null,
          paymentStatus,
          customAnswers: answers,
          checkedInAt: r.checked_in_at ? String(r.checked_in_at) : null,
          createdAt: String(r.created_at),
          isLive: true,
        };
      });

      setUsingLiveData(true);
      setRows(mapped);
    } finally {
      setLoading(false);
    }
  }, [events]);

  useEffect(() => {
    fetchRegistrations();
  }, [fetchRegistrations]);

  const handleToggleCheckIn = async (row: EventRegistrationRow) => {
    const nextCheckedIn = row.checkedInAt ? null : new Date().toISOString();
    if (!row.isLive || !isAdmin || !isSupabaseConfigured()) {
      setRows((prev) =>
        prev.map((item) =>
          item.id === row.id ? { ...item, checkedInAt: nextCheckedIn } : item
        )
      );
      showToast(nextCheckedIn ? "Check-in dicatat (Demo)" : "Check-in dibatalkan (Demo)");
      return;
    }

    setBusyId(row.id);
    const supabase = createClient();
    const { error } = await supabase
      .from("event_registrations")
      .update({ checked_in_at: nextCheckedIn })
      .eq("id", row.id);
    setBusyId(null);

    if (error) {
      setErrorMsg(error.message);
      return;
    }

    setRows((prev) =>
      prev.map((item) =>
        item.id === row.id ? { ...item, checkedInAt: nextCheckedIn } : item
      )
    );
    showToast(nextCheckedIn ? "Pilot berhasil check-in" : "Check-in dibatalkan");
  };

  const handlePaymentStatusChange = async (
    row: EventRegistrationRow,
    nextStatus: EventRegistrationRow["paymentStatus"]
  ) => {
    if (!row.isLive || !isAdmin || !isSupabaseConfigured()) {
      setRows((prev) =>
        prev.map((item) =>
          item.id === row.id ? { ...item, paymentStatus: nextStatus } : item
        )
      );
      showToast("Status pembayaran diperbarui (Demo)");
      return;
    }

    setBusyId(row.id);
    const supabase = createClient();
    const { error } = await supabase
      .from("event_registrations")
      .update({ payment_status: nextStatus })
      .eq("id", row.id);
    setBusyId(null);

    if (error) {
      setErrorMsg(error.message);
      return;
    }

    setRows((prev) =>
      prev.map((item) =>
        item.id === row.id ? { ...item, paymentStatus: nextStatus } : item
      )
    );
    showToast("Status pembayaran diperbarui");
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      if (eventFilter !== "all" && r.eventId !== eventFilter) return false;
      if (paymentFilter !== "all" && r.paymentStatus !== paymentFilter) return false;
      if (
        q &&
        !r.pilotCallsign.toLowerCase().includes(q) &&
        !r.pilotName.toLowerCase().includes(q) &&
        !r.qrCodeRef.toLowerCase().includes(q) &&
        !r.eventTitle.toLowerCase().includes(q) &&
        !(r.vtxSystem ?? "").toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [rows, eventFilter, paymentFilter, search]);

  const handleScanCheckIn = useCallback(
    async (rawCode: string) => {
      const normalized = rawCode.replace(/^#/, "").trim().toUpperCase();
      const match = rows.find(
        (r) => r.qrCodeRef.replace(/^#/, "").trim().toUpperCase() === normalized
      );
      if (!match) {
        setErrorMsg(`Kode QR "${rawCode}" tidak ditemukan di daftar pendaftar.`);
        return;
      }
      if (match.checkedInAt) {
        showToast(`${match.pilotCallsign} (${match.qrCodeRef}) sudah check-in sebelumnya.`);
        return;
      }
      await handleToggleCheckIn(match);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [rows, isAdmin]
  );

  const checkedInCount = rows.filter((r) => Boolean(r.checkedInAt)).length;
  const pendingPaymentCount = rows.filter((r) => r.paymentStatus === "pending").length;

  return (
    <section className="bg-surface-container border border-outline rounded-lg p-5 sm:p-6 flex flex-col gap-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-outline pb-4">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2">
            <h2 className="font-headline text-headline-md uppercase text-on-surface">
              Daftar Pendaftar Event
            </h2>
            <span className="px-2 py-0.5 rounded-sm bg-surface-deep border border-outline text-[10px] font-semibold uppercase tracking-wider text-on-surface-muted">
              {usingLiveData ? "Supabase Live" : "Demo Data"}
            </span>
          </div>
          <p className="text-xs text-on-surface-muted">
            Total {rows.length} pendaftar • {checkedInCount} sudah check-in • {pendingPaymentCount} pembayaran menunggu verifikasi
          </p>
        </div>

        <button
          type="button"
          onClick={fetchRegistrations}
          disabled={loading}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-surface-deep border border-outline hover:border-outline-strong text-xs font-semibold uppercase tracking-wider text-on-surface cursor-pointer w-fit"
        >
          <RefreshCw className={cn("w-3.5 h-3.5", loading && "animate-spin")} />
          Refresh
        </button>
      </div>

      {toast && (
        <div className="rounded bg-success/15 border border-success/40 px-3 py-2 text-xs text-green-400">
          {toast}
        </div>
      )}
      {errorMsg && (
        <div className="rounded bg-primary/15 border border-primary/40 px-3 py-2 text-xs text-primary">
          {errorMsg}
        </div>
      )}

      {/* QR Camera Scanner & Manual Check-In */}
      <EventQrScanner onScanCode={handleScanCheckIn} />

      {/* Filters */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
        <div className="md:col-span-5 relative">
          <Search className="w-4 h-4 text-on-surface-muted absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari callsign, nama, QR ref, VTX..."
            className="w-full rounded bg-surface-deep border border-outline focus:border-secondary focus:ring-0 text-sm text-on-surface pl-9 pr-3 py-2"
          />
        </div>

        <div className="md:col-span-4">
          <select
            value={eventFilter}
            onChange={(e) => setEventFilter(e.target.value)}
            className="w-full rounded bg-surface-deep border border-outline focus:border-secondary focus:ring-0 text-sm text-on-surface px-3 py-2"
          >
            <option value="all">Semua Event</option>
            {events.map((ev) => (
              <option key={ev.id} value={ev.id}>
                {ev.title}
              </option>
            ))}
          </select>
        </div>

        <div className="md:col-span-3">
          <select
            value={paymentFilter}
            onChange={(e) => setPaymentFilter(e.target.value)}
            className="w-full rounded bg-surface-deep border border-outline focus:border-secondary focus:ring-0 text-sm text-on-surface px-3 py-2"
          >
            <option value="all">Semua Status Bayar</option>
            <option value="free">Gratis</option>
            <option value="pending">Pending</option>
            <option value="paid">Paid</option>
            <option value="rejected">Rejected</option>
          </select>
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto">
        {loading && rows.length === 0 ? (
          <div className="py-10 flex items-center justify-center gap-2 text-sm text-on-surface-muted">
            <Loader2 className="w-4 h-4 animate-spin" />
            Memuat daftar pendaftar...
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-10 text-center text-sm text-on-surface-muted border border-dashed border-outline rounded">
            Belum ada pendaftar yang cocok dengan filter.
          </div>
        ) : (
          <table className="w-full text-sm text-left min-w-[780px]">
            <thead className="text-xs uppercase text-on-surface-muted border-b border-outline">
              <tr>
                <th className="py-2.5 pr-4">QR Ref</th>
                <th className="py-2.5 pr-4">Pilot</th>
                <th className="py-2.5 pr-4">Event</th>
                <th className="py-2.5 pr-4">VTX / Jawaban</th>
                <th className="py-2.5 pr-4">Pembayaran</th>
                <th className="py-2.5">Check-In</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline">
              {filtered.map((row) => {
                const extraEntries = Object.entries(row.customAnswers).filter(
                  ([, v]) => v !== null && v !== undefined && String(v).trim() !== ""
                );
                return (
                  <tr key={row.id} className="align-top">
                    <td className="py-3 pr-4">
                      <span className="font-mono text-xs text-on-surface block">
                        {row.qrCodeRef}
                      </span>
                      <span className="text-[11px] text-on-surface-muted">
                        {formatDateTime(row.createdAt)}
                      </span>
                    </td>
                    <td className="py-3 pr-4">
                      <p className="font-semibold text-on-surface">
                        {row.pilotCallsign}
                      </p>
                      <p className="text-xs text-on-surface-muted">{row.pilotName}</p>
                      {row.pilotWhatsapp && (
                        <p className="text-[11px] text-on-surface-muted tabular-nums">
                          {row.pilotWhatsapp}
                        </p>
                      )}
                    </td>
                    <td className="py-3 pr-4 text-on-surface">
                      {row.eventTitle}
                    </td>
                    <td className="py-3 pr-4">
                      {row.vtxSystem && (
                        <span className="inline-block px-2 py-0.5 rounded-sm bg-surface-deep border border-outline text-[11px] font-semibold text-on-surface mb-1">
                          {row.vtxSystem}
                        </span>
                      )}
                      {extraEntries.length > 0 && (
                        <ul className="flex flex-col gap-0.5 text-[11px] text-on-surface-muted">
                          {extraEntries.map(([k, v]) => (
                            <li key={k}>
                              <span className="text-on-surface/80">{k}:</span>{" "}
                              {String(v)}
                            </li>
                          ))}
                        </ul>
                      )}
                      {!row.vtxSystem && extraEntries.length === 0 && (
                        <span className="text-xs text-on-surface-muted">—</span>
                      )}
                    </td>
                    <td className="py-3 pr-4">
                      <div className="flex flex-col gap-1.5">
                        <span className="text-xs font-semibold text-on-surface tabular-nums">
                          {row.amountPaid > 0 ? formatRupiah(row.amountPaid) : "Gratis"}
                          {row.paymentMethod ? ` • ${row.paymentMethod.toUpperCase()}` : ""}
                        </span>
                        <select
                          aria-label={`Status pembayaran ${row.pilotCallsign}`}
                          value={row.paymentStatus}
                          disabled={busyId === row.id}
                          onChange={(e) =>
                            handlePaymentStatusChange(
                              row,
                              e.target.value as EventRegistrationRow["paymentStatus"]
                            )
                          }
                          className={cn(
                            "rounded border text-[11px] font-semibold uppercase px-2 py-1 focus:ring-0",
                            row.paymentStatus === "paid" &&
                              "bg-success/15 border-success/40 text-green-400",
                            row.paymentStatus === "pending" &&
                              "bg-amber-500/15 border-amber-500/40 text-amber-300",
                            row.paymentStatus === "rejected" &&
                              "bg-primary/15 border-primary/40 text-primary",
                            row.paymentStatus === "free" &&
                              "bg-surface-deep border-outline text-on-surface-muted"
                          )}
                        >
                          <option value="free">Free</option>
                          <option value="pending">Pending</option>
                          <option value="paid">Paid</option>
                          <option value="rejected">Rejected</option>
                        </select>
                      </div>
                    </td>
                    <td className="py-3">
                      <button
                        type="button"
                        disabled={busyId === row.id}
                        onClick={() => handleToggleCheckIn(row)}
                        className={cn(
                          "inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-semibold uppercase tracking-wider cursor-pointer transition-colors whitespace-nowrap",
                          row.checkedInAt
                            ? "bg-success/20 border border-success/40 text-green-400 hover:bg-success/30"
                            : "bg-surface-deep border border-outline-strong text-on-surface hover:border-primary hover:text-primary"
                        )}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        {row.checkedInAt ? "Checked In" : "Check-In"}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </section>
  );
}

"use client";

import { useCallback, useEffect, useState } from "react";
import { Loader2, RefreshCw } from "lucide-react";
import { useAuth } from "@/components/auth/auth-context";
import { AdminShell } from "@/components/admin/admin-sub-nav";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { cn, formatRupiah } from "@/lib/utils";
import type {
  FeeType,
  PlatformSettings,
  Product,
  RentalBooking,
  RentalStatus,
} from "@/types/database";

interface QueueItem {
  id: string;
  seller: string;
  item: string;
  condition: string;
  price: number;
  isLive?: boolean;
}

interface RentalRow {
  id: string;
  gear: string;
  renter: string;
  dates: string;
  deposit: number;
  status: RentalStatus;
  isLive?: boolean;
}

const DEMO_QUEUE: QueueItem[] = [
  { id: "m1", seller: "@VortexFPV", item: 'ImpulseRC Apex 5" Top Plate', condition: "New", price: 320000 },
  { id: "m2", seller: "@KazeFPV", item: "Foxeer Reaper Extreme VTX", condition: "Used", price: 650000 },
  { id: "m3", seller: "@Nebula7", item: "Tattu R-Line 6S 1300mAh (x2)", condition: "Used", price: 540000 },
];

const DEMO_RENTALS: RentalRow[] = [
  {
    id: "r1",
    gear: "Ground Station Streamer Pack #1",
    renter: "@RyuSpeed",
    dates: "24–27 Jan",
    deposit: 200000,
    status: "reserved",
  },
  {
    id: "r2",
    gear: "HDZero Diversity Capture Kit",
    renter: "@KestrelFPV",
    dates: "19–21 Jan",
    deposit: 200000,
    status: "picked_up",
  },
];

const RENTAL_STATUS_LABELS: { value: RentalStatus; label: string }[] = [
  { value: "reserved", label: "Reserved" },
  { value: "picked_up", label: "Picked Up" },
  { value: "returned", label: "Returned" },
  { value: "deposit_refunded", label: "Deposit Refunded" },
  { value: "deposit_forfeited", label: "Deposit Forfeited" },
  { value: "cancelled", label: "Cancelled" },
];

function formatCompactRupiah(amount: number): string {
  if (amount >= 1_000_000) {
    return `Rp ${(amount / 1_000_000).toFixed(1).replace(/\.0$/, "")}M`;
  }
  if (amount >= 1_000) {
    return `Rp ${Math.round(amount / 1_000)}K`;
  }
  return formatRupiah(amount);
}

function formatRentalRange(startIso: string, endIso: string): string {
  const s = new Date(startIso);
  const e = new Date(endIso);
  if (Number.isNaN(s.getTime()) || Number.isNaN(e.getTime())) {
    return `${startIso} – ${endIso}`;
  }
  const startStr = s.toLocaleDateString("id-ID", { day: "2-digit", month: "short" });
  const endStr = e.toLocaleDateString("id-ID", { day: "2-digit", month: "short" });
  return `${startStr} – ${endStr}`;
}

export default function AdminOperationsPage() {
  const { user, profile } = useAuth();
  const isAdmin = profile?.role === "admin";

  const [tab, setTab] = useState<"moderation" | "rentals">("moderation");
  const [queue, setQueue] = useState<QueueItem[]>(DEMO_QUEUE);
  const [rentals, setRentals] = useState<RentalRow[]>(DEMO_RENTALS);
  const [monthlyGmv, setMonthlyGmv] = useState<number>(18_400_000);
  const [pendingPayouts, setPendingPayouts] = useState<number>(1_680_000);
  const [decisions, setDecisions] = useState<Record<string, "Approved" | "Rejected">>({});
  const [feeType, setFeeType] = useState<FeeType>("percentage");
  const [feePercent, setFeePercent] = useState(5);
  const [feeFixed, setFeeFixed] = useState(0);
  const [savingFee, setSavingFee] = useState(false);
  const [feeSaved, setFeeSaved] = useState(false);
  const [transferred, setTransferred] = useState<Record<string, boolean>>({});
  const [usingLiveData, setUsingLiveData] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [busyRentalId, setBusyRentalId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const fetchAdminData = useCallback(async () => {
    if (!isSupabaseConfigured()) {
      setUsingLiveData(false);
      return;
    }

    setRefreshing(true);
    setErrorMsg(null);
    try {
      const supabase = createClient();

      const { data: settingsData } = await supabase
        .from("platform_settings")
        .select("*")
        .eq("id", "global")
        .maybeSingle();

      if (settingsData) {
        const s = settingsData as PlatformSettings;
        setFeeType(s.seller_fee_type);
        setFeePercent(Number(s.seller_fee_percent));
        setFeeFixed(s.seller_fee_fixed);
      }

      if (!isAdmin) {
        setUsingLiveData(false);
        return;
      }

      const monthStart = new Date();
      monthStart.setDate(1);
      monthStart.setHours(0, 0, 0, 0);

      const [pendingRes, rentalsRes, ordersRes, payoutsRes] = await Promise.all([
        supabase
          .from("products")
          .select("*")
          .eq("moderation_status", "pending_review")
          .order("created_at", { ascending: false }),
        supabase
          .from("rental_bookings")
          .select("*")
          .order("start_date", { ascending: true })
          .limit(25),
        supabase
          .from("orders")
          .select("total_amount, created_at")
          .eq("payment_status", "paid")
          .gte("created_at", monthStart.toISOString()),
        supabase
          .from("seller_payouts")
          .select("net_amount")
          .eq("payout_status", "pending"),
      ]);

      // Resolve seller callsigns for pending queue
      if (pendingRes.data) {
        const pendingProducts = pendingRes.data as Product[];
        const sellerIds = Array.from(
          new Set(pendingProducts.map((p) => p.seller_id).filter(Boolean))
        );
        const sellerMap = new Map<string, string>();
        if (sellerIds.length > 0) {
          const { data: pilots } = await supabase
            .from("public_pilots")
            .select("id, callsign")
            .in("id", sellerIds);
          for (const p of (pilots ?? []) as { id: string; callsign: string }[]) {
            sellerMap.set(p.id, `@${p.callsign}`);
          }
        }

        setQueue(
          pendingProducts.map((p) => ({
            id: p.id,
            seller: sellerMap.get(p.seller_id) || "Member",
            item: p.name,
            condition: p.condition === "used" ? "Used" : "New",
            price: p.base_price,
            isLive: true,
          }))
        );
        setDecisions({});
      }

      // Resolve gear titles and renter callsigns for rental schedule
      if (rentalsRes.data) {
        const rentalList = rentalsRes.data as RentalBooking[];
        const prodIds = Array.from(
          new Set(rentalList.map((r) => r.product_id).filter(Boolean))
        );
        const renterIds = Array.from(
          new Set(rentalList.map((r) => r.renter_id).filter(Boolean))
        );

        const prodMap = new Map<string, string>();
        const renterMap = new Map<string, string>();

        await Promise.all([
          prodIds.length > 0
            ? supabase
                .from("products")
                .select("id, name")
                .in("id", prodIds)
                .then(({ data }) => {
                  for (const p of (data ?? []) as { id: string; name: string }[]) {
                    prodMap.set(p.id, p.name);
                  }
                })
            : Promise.resolve(),
          renterIds.length > 0
            ? supabase
                .from("public_pilots")
                .select("id, callsign")
                .in("id", renterIds)
                .then(({ data }) => {
                  for (const p of (data ?? []) as {
                    id: string;
                    callsign: string;
                  }[]) {
                    renterMap.set(p.id, `@${p.callsign}`);
                  }
                })
            : Promise.resolve(),
        ]);

        setRentals(
          rentalList.map((r) => ({
            id: r.id,
            gear: prodMap.get(r.product_id) || "Streamer Gear Unit",
            renter: renterMap.get(r.renter_id) || "Member",
            dates: formatRentalRange(r.start_date, r.end_date),
            deposit: r.deposit_amount,
            status: r.rental_status,
            isLive: true,
          }))
        );
      }

      // Live KPIs
      if (ordersRes.data) {
        const sumGmv = ordersRes.data.reduce(
          (acc, o) => acc + Number((o as { total_amount: number }).total_amount || 0),
          0
        );
        setMonthlyGmv(sumGmv);
      }

      if (payoutsRes.data) {
        const sumPayouts = payoutsRes.data.reduce(
          (acc, p) => acc + Number((p as { net_amount: number }).net_amount || 0),
          0
        );
        setPendingPayouts(sumPayouts);
      }

      setUsingLiveData(true);
      setLastSyncedAt(
        new Date().toLocaleTimeString("id-ID", {
          hour: "2-digit",
          minute: "2-digit",
        })
      );
      window.dispatchEvent(new Event("tw:admin-moderation-updated"));
    } finally {
      setRefreshing(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    fetchAdminData();
  }, [fetchAdminData]);

  const handleModerate = async (
    row: QueueItem,
    decision: "Approved" | "Rejected"
  ) => {
    if (!row.isLive || !isAdmin || !isSupabaseConfigured()) {
      setDecisions((d) => ({ ...d, [row.id]: decision }));
      return;
    }

    setErrorMsg(null);
    const note =
      decision === "Rejected"
        ? window.prompt("Alasan penolakan (ditampilkan ke penjual):") ||
          "Foto atau informasi produk belum lengkap."
        : null;

    const supabase = createClient();
    const { error } = await supabase
      .from("products")
      .update({
        moderation_status: decision === "Approved" ? "approved" : "rejected",
        moderation_note: note,
      })
      .eq("id", row.id);

    if (error) {
      setErrorMsg(error.message);
      return;
    }

    setDecisions((d) => ({ ...d, [row.id]: decision }));
    setQueue((prev) => prev.filter((item) => item.id !== row.id));
    window.dispatchEvent(new Event("tw:admin-moderation-updated"));
    fetch("/api/notifications/event", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        event: "product_moderation",
        productId: row.id,
        decision: decision === "Approved" ? "approved" : "rejected",
        note,
      }),
    }).catch(() => {});
  };

  const handleRentalStatusChange = async (
    row: RentalRow,
    nextStatus: RentalStatus
  ) => {
    if (!row.isLive || !isAdmin || !isSupabaseConfigured()) {
      setRentals((prev) =>
        prev.map((item) =>
          item.id === row.id ? { ...item, status: nextStatus } : item
        )
      );
      return;
    }

    setBusyRentalId(row.id);
    setErrorMsg(null);
    const supabase = createClient();
    const { error } = await supabase
      .from("rental_bookings")
      .update({ rental_status: nextStatus })
      .eq("id", row.id);
    setBusyRentalId(null);

    if (error) {
      setErrorMsg(error.message);
      return;
    }

    setRentals((prev) =>
      prev.map((item) =>
        item.id === row.id ? { ...item, status: nextStatus } : item
      )
    );
  };

  const handleSaveFee = async () => {
    if (!user || !isAdmin || !isSupabaseConfigured()) {
      setFeeSaved(true);
      return;
    }

    setSavingFee(true);
    setErrorMsg(null);
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("platform_settings")
        .update({
          seller_fee_type: feeType,
          seller_fee_percent: feePercent,
          seller_fee_fixed: feeFixed,
          updated_by: user.id,
        })
        .eq("id", "global");
      if (error) throw error;
      setFeeSaved(true);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Gagal menyimpan fee.");
    } finally {
      setSavingFee(false);
    }
  };

  const activeRentalsCount = rentals.filter(
    (r) => r.status === "reserved" || r.status === "picked_up"
  ).length;

  return (
    <div className="min-h-screen flex flex-col bg-surface">
      <Navbar />
      <AdminShell>
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-outline pb-6">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-1">
              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-sm bg-surface-container border border-outline text-[11px] font-semibold uppercase tracking-wider text-on-surface-muted">
                <span
                  className={cn(
                    "w-1.5 h-1.5 rounded-full",
                    usingLiveData ? "bg-green-500 animate-pulse" : "bg-primary"
                  )}
                />
                {usingLiveData ? "Supabase Live" : "Demo Data"}
                {lastSyncedAt && (
                  <span className="tabular-nums opacity-75">• {lastSyncedAt}</span>
                )}
              </span>
              {isSupabaseConfigured() && (
                <button
                  type="button"
                  onClick={fetchAdminData}
                  disabled={refreshing}
                  aria-label="Refresh admin data"
                  className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-sm bg-surface-container border border-outline hover:border-outline-strong text-[11px] font-semibold uppercase tracking-wider text-on-surface-muted hover:text-on-surface cursor-pointer disabled:opacity-60"
                >
                  <RefreshCw
                    className={cn("w-3 h-3", refreshing && "animate-spin")}
                  />
                  Refresh
                </button>
              )}
            </div>
            <h1 className="font-headline text-display-md-mobile lg:text-display-md uppercase text-on-surface mt-1">
              ADMIN OPERATIONS
            </h1>
          </div>
          <div className="flex gap-2">
            <span className="px-3 py-1.5 rounded bg-surface-container border border-outline text-xs uppercase font-semibold text-on-surface-muted">
              Role: {isAdmin ? "Super Admin" : "Preview"}
            </span>
          </div>
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="p-3 rounded bg-surface-container border border-primary/60 text-sm text-primary"
          >
            {errorMsg}
          </div>
        )}

        {/* KPI Grid */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: "Monthly GMV", value: formatCompactRupiah(monthlyGmv) },
            { label: "Pending Approvals", value: String(queue.length), highlight: true },
            { label: "Active Rentals", value: String(activeRentalsCount) },
            { label: "Pending Payouts", value: formatCompactRupiah(pendingPayouts) },
          ].map((k) => (
            <div
              key={k.label}
              className={cn(
                "rounded-md bg-surface-container border p-5",
                k.highlight ? "border-primary/60" : "border-outline"
              )}
            >
              <p className={cn("text-xs font-semibold uppercase tracking-wider", k.highlight ? "text-primary" : "text-on-surface-muted")}>
                {k.label}
              </p>
              <p className="font-headline text-headline-lg tabular-nums mt-1 text-on-surface">
                {k.value}
              </p>
            </div>
          ))}
        </section>

        {/* Split Operations */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left: Moderation & Rentals */}
          <section id="ops-workspace" className="lg:col-span-7 rounded-md bg-surface-container border border-outline p-5 flex flex-col gap-4">
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setTab("moderation")}
                className={cn(
                  "px-4 py-2 rounded text-xs font-semibold uppercase cursor-pointer",
                  tab === "moderation"
                    ? "bg-primary text-on-primary"
                    : "bg-surface border border-outline text-on-surface-muted"
                )}
              >
                Listing Moderation Queue ({queue.length})
              </button>
              <button
                type="button"
                onClick={() => setTab("rentals")}
                className={cn(
                  "px-4 py-2 rounded text-xs font-semibold uppercase cursor-pointer",
                  tab === "rentals"
                    ? "bg-primary text-on-primary"
                    : "bg-surface border border-outline text-on-surface-muted"
                )}
              >
                Streamer Rental Schedule ({rentals.length})
              </button>
            </div>

            {tab === "moderation" ? (
              queue.length === 0 ? (
                <p className="py-8 text-center text-sm text-on-surface-muted">
                  Tidak ada listing yang menunggu persetujuan saat ini.
                </p>
              ) : (
                <div className="divide-y divide-outline">
                  {queue.map((row) => (
                    <div key={row.id} className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <p className="text-sm font-semibold text-on-surface">{row.item}</p>
                        <p className="text-xs text-on-surface-muted">
                          {row.seller} • {row.condition} • {formatRupiah(row.price)}
                        </p>
                      </div>
                      {decisions[row.id] ? (
                        <span className="px-2.5 py-1 rounded-sm bg-surface border border-outline-strong text-xs font-semibold uppercase w-fit">
                          {decisions[row.id]}
                        </span>
                      ) : (
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => handleModerate(row, "Approved")}
                            className="px-3 py-1.5 rounded bg-secondary text-on-secondary text-xs font-semibold uppercase cursor-pointer"
                          >
                            Approve
                          </button>
                          <button
                            type="button"
                            onClick={() => handleModerate(row, "Rejected")}
                            className="px-3 py-1.5 rounded border border-primary text-primary hover:bg-primary hover:text-on-primary text-xs font-semibold uppercase cursor-pointer transition-colors"
                          >
                            Reject
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )
            ) : rentals.length === 0 ? (
              <p className="py-8 text-center text-sm text-on-surface-muted">
                Belum ada jadwal booking sewa gear saat ini.
              </p>
            ) : (
              <div className="divide-y divide-outline">
                {rentals.map((r) => (
                  <div key={r.id} className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-on-surface">{r.gear}</p>
                      <p className="text-xs text-on-surface-muted">
                        {r.renter} • {r.dates} • Mandatory Deposit: {formatRupiah(r.deposit)}
                      </p>
                    </div>
                    <select
                      aria-label={`Status for ${r.gear}`}
                      value={r.status}
                      disabled={busyRentalId === r.id}
                      onChange={(e) =>
                        handleRentalStatusChange(r, e.target.value as RentalStatus)
                      }
                      className="rounded bg-surface border border-outline text-xs font-semibold uppercase px-3 py-2 text-on-surface disabled:opacity-60"
                    >
                      {RENTAL_STATUS_LABELS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Right: Platform Fee Config & Payouts */}
          <div className="lg:col-span-5 flex flex-col gap-6">
            <section id="fee-settings" className="rounded-md bg-surface-container border border-outline p-5 flex flex-col gap-4">
              <h2 className="font-headline text-headline-sm uppercase text-on-surface">
                Platform Fee Settings
              </h2>
              <label className="flex flex-col gap-1 text-xs font-semibold uppercase text-on-surface-muted">
                Fee Type
                <select
                  value={feeType}
                  onChange={(e) => {
                    setFeeType(e.target.value as FeeType);
                    setFeeSaved(false);
                  }}
                  className="rounded bg-surface border border-outline text-sm px-3 py-2 text-on-surface"
                >
                  <option value="percentage">Percentage (%)</option>
                  <option value="fixed">Fixed Amount (Rp)</option>
                  <option value="hybrid">Hybrid (% + Rp)</option>
                </select>
              </label>

              <div className="grid grid-cols-2 gap-3">
                <label className="flex flex-col gap-1 text-xs font-semibold uppercase text-on-surface-muted">
                  Seller Fee (%)
                  <input
                    type="number"
                    min={0}
                    max={50}
                    value={feePercent}
                    onChange={(e) => {
                      setFeePercent(Number(e.target.value) || 0);
                      setFeeSaved(false);
                    }}
                    className="rounded bg-surface border border-outline text-sm px-3 py-2 text-on-surface tabular-nums"
                  />
                </label>
                <label className="flex flex-col gap-1 text-xs font-semibold uppercase text-on-surface-muted">
                  Fixed Fee (Rp)
                  <input
                    type="number"
                    min={0}
                    step={1000}
                    value={feeFixed}
                    onChange={(e) => {
                      setFeeFixed(Number(e.target.value) || 0);
                      setFeeSaved(false);
                    }}
                    className="rounded bg-surface border border-outline text-sm px-3 py-2 text-on-surface tabular-nums"
                  />
                </label>
              </div>

              <button
                type="button"
                disabled={savingFee}
                onClick={handleSaveFee}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded bg-primary hover:bg-primary-hover text-on-primary text-xs font-semibold uppercase tracking-wider cursor-pointer disabled:opacity-60"
              >
                {savingFee && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                {feeSaved ? "Saved to Platform Settings" : "Save Platform Fee"}
              </button>
            </section>

            <section className="rounded-md bg-surface-container border border-outline p-5 flex flex-col gap-3">
              <h2 className="font-headline text-headline-sm uppercase text-on-surface">
                Member Payout Queue
              </h2>
              {[
                { id: "p1", seller: "@VortexFPV", bank: "BCA ••8821", net: 427500 },
                { id: "p2", seller: "@AetherCine", bank: "Mandiri ••4410", net: 1254000 },
              ].map((p) => (
                <div
                  key={p.id}
                  className="py-3 border-t border-outline flex items-center justify-between gap-2"
                >
                  <div>
                    <p className="text-sm font-semibold text-on-surface">{p.seller}</p>
                    <p className="text-xs text-on-surface-muted tabular-nums">
                      {p.bank} • {formatRupiah(p.net)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setTransferred((t) => ({ ...t, [p.id]: true }))}
                    className={cn(
                      "px-3 py-1.5 rounded text-xs font-semibold uppercase cursor-pointer",
                      transferred[p.id]
                        ? "bg-surface border border-outline-strong text-on-surface-muted"
                        : "bg-secondary text-on-secondary"
                    )}
                  >
                    {transferred[p.id] ? "Transferred" : "Mark Paid"}
                  </button>
                </div>
              ))}
            </section>
          </div>
        </div>
      </AdminShell>
      <Footer />
    </div>
  );
}

"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import { useAuth } from "@/components/auth/auth-context";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { cn, formatRupiah } from "@/lib/utils";
import type { FeeType, PlatformSettings, Product } from "@/types/database";

interface QueueItem {
  id: string;
  seller: string;
  item: string;
  condition: string;
  price: number;
  isLive?: boolean;
}

const DEMO_QUEUE: QueueItem[] = [
  { id: "m1", seller: "@VortexFPV", item: 'ImpulseRC Apex 5" Top Plate', condition: "New", price: 320000 },
  { id: "m2", seller: "@KazeFPV", item: "Foxeer Reaper Extreme VTX", condition: "Used", price: 650000 },
  { id: "m3", seller: "@Nebula7", item: "Tattu R-Line 6S 1300mAh (x2)", condition: "Used", price: 540000 },
];

const RENTALS = [
  { id: "r1", gear: "Ground Station Streamer Pack #1", renter: "@RyuSpeed", dates: "24–27 Jan", deposit: 200000, status: "Reserved" },
  { id: "r2", gear: "HDZero Diversity Capture Kit", renter: "@KestrelFPV", dates: "19–21 Jan", deposit: 200000, status: "Picked Up" },
];

export default function AdminOperationsPage() {
  const { user, profile } = useAuth();
  const isAdmin = profile?.role === "admin";

  const [tab, setTab] = useState<"moderation" | "rentals">("moderation");
  const [queue, setQueue] = useState<QueueItem[]>(DEMO_QUEUE);
  const [decisions, setDecisions] = useState<Record<string, "Approved" | "Rejected">>({});
  const [feeType, setFeeType] = useState<FeeType>("percentage");
  const [feePercent, setFeePercent] = useState(5);
  const [feeFixed, setFeeFixed] = useState(0);
  const [savingFee, setSavingFee] = useState(false);
  const [feeSaved, setFeeSaved] = useState(false);
  const [transferred, setTransferred] = useState<Record<string, boolean>>({});
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const fetchAdminData = useCallback(async () => {
    if (!isSupabaseConfigured()) return;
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

    if (!isAdmin) return;
    const { data: pending } = await supabase
      .from("products")
      .select("*")
      .eq("moderation_status", "pending_review")
      .order("created_at", { ascending: false });

    if (pending) {
      const sellerIds = Array.from(
        new Set((pending as Product[]).map((p) => p.seller_id))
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
        (pending as Product[]).map((p) => ({
          id: p.id,
          seller: sellerMap.get(p.seller_id) || "Member",
          item: p.name,
          condition: p.condition === "used" ? "Used" : "New",
          price: p.base_price,
          isLive: true,
        }))
      );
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

  return (
    <div className="min-h-screen flex flex-col bg-surface">
      <Navbar />

      {/* Admin Sub-Nav */}
      <div className="border-b border-outline bg-surface-container/60">
        <div className="max-w-7xl mx-auto px-4 lg:px-6 h-12 flex items-center justify-between gap-4">
          <div className="flex items-center gap-6 overflow-x-auto">
            <span className="hidden sm:inline-flex px-2 py-0.5 rounded-sm bg-surface border border-outline-strong text-on-surface font-label text-label-sm uppercase tracking-wider shrink-0">
              BASECAMP ADMIN
            </span>
            <Link
              href="/admin"
              className="font-label text-label-md uppercase tracking-wider text-on-surface border-b-2 border-primary py-3 whitespace-nowrap"
            >
              Operations
            </Link>
            <Link
              href="/admin/products"
              className="font-label text-label-md uppercase tracking-wider text-on-surface-muted hover:text-on-surface transition-colors whitespace-nowrap"
            >
              Catalog &amp; Rental CRUD
            </Link>
            <Link
              href="/admin/events"
              className="font-label text-label-md uppercase tracking-wider text-on-surface-muted hover:text-on-surface transition-colors whitespace-nowrap"
            >
              Event Management
            </Link>
            <Link
              href="/shop"
              className="font-label text-label-md uppercase tracking-wider text-on-surface-muted hover:text-on-surface transition-colors whitespace-nowrap"
            >
              Live Storefront
            </Link>
          </div>
          <Link
            href="/admin/products"
            className="hidden md:inline-flex items-center px-3 py-1 rounded border border-outline-strong hover:border-secondary text-on-surface font-label text-label-sm uppercase tracking-wider transition-colors whitespace-nowrap"
          >
            + Manage SKUs
          </Link>
        </div>
      </div>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 lg:px-6 py-10 flex flex-col gap-8">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-outline pb-6">
          <div>
            <span className="text-xs font-semibold uppercase tracking-wider text-primary">
              Throttle Warriors Operations
            </span>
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
            { label: "Monthly GMV", value: "Rp 18.4M" },
            { label: "Pending Approvals", value: String(queue.length), highlight: true },
            { label: "Active Rentals", value: String(RENTALS.length) },
            { label: "Pending Payouts", value: "Rp 1.68M" },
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
          <section className="lg:col-span-7 rounded-md bg-surface-container border border-outline p-5 flex flex-col gap-4">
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
                Streamer Rental Schedule ({RENTALS.length})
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
            ) : (
              <div className="divide-y divide-outline">
                {RENTALS.map((r) => (
                  <div key={r.id} className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-on-surface">{r.gear}</p>
                      <p className="text-xs text-on-surface-muted">
                        {r.renter} • {r.dates} • Mandatory Deposit: {formatRupiah(r.deposit)}
                      </p>
                    </div>
                    <select
                      aria-label={`Status for ${r.gear}`}
                      defaultValue={r.status}
                      className="rounded bg-surface border border-outline text-xs font-semibold uppercase px-3 py-2 text-on-surface"
                    >
                      <option>Reserved</option>
                      <option>Picked Up</option>
                      <option>Returned</option>
                      <option>Deposit Refunded</option>
                      <option>Deposit Forfeited</option>
                    </select>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Right: Platform Fee Config & Payouts */}
          <div className="lg:col-span-5 flex flex-col gap-6">
            <section className="rounded-md bg-surface-container border border-outline p-5 flex flex-col gap-4">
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
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded bg-primary hover:bg-primary-hover disabled:opacity-60 text-on-primary text-xs font-semibold uppercase tracking-wider cursor-pointer"
              >
                {savingFee && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                {feeSaved ? "Fee Settings Saved" : "Save Fee Settings"}
              </button>
            </section>

            <section className="rounded-md bg-surface-container border border-outline p-5 flex flex-col gap-4">
              <h2 className="font-headline text-headline-sm uppercase text-on-surface">
                Member Payout Queue
              </h2>
              <div className="divide-y divide-outline">
                {[
                  { id: "p1", seller: "@VortexFPV", bank: "BCA • 1234567890", net: 427500 },
                  { id: "p2", seller: "@RyuSpeed", bank: "Mandiri • 9876543210", net: 1250000 },
                ].map((p) => (
                  <div key={p.id} className="py-3 flex items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-on-surface">{p.seller}</p>
                      <p className="text-xs text-on-surface-muted">
                        {p.bank} • Net {formatRupiah(p.net)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setTransferred((t) => ({ ...t, [p.id]: true }))}
                      className={cn(
                        "px-3 py-1.5 rounded text-xs font-semibold uppercase cursor-pointer",
                        transferred[p.id]
                          ? "bg-tertiary text-on-surface-muted"
                          : "bg-secondary text-on-secondary hover:bg-white/90"
                      )}
                    >
                      {transferred[p.id] ? "Transferred" : "Mark Transferred"}
                    </button>
                  </div>
                ))}
              </div>
            </section>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}

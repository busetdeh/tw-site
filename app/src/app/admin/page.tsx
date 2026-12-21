"use client";

import { useState } from "react";
import Link from "next/link";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { cn, formatRupiah } from "@/lib/utils";

const MODERATION_QUEUE = [
  { id: "m1", seller: "@VortexFPV", item: 'ImpulseRC Apex 5" Top Plate', condition: "New", price: 320000 },
  { id: "m2", seller: "@KazeFPV", item: "Foxeer Reaper Extreme VTX", condition: "Used", price: 650000 },
  { id: "m3", seller: "@Nebula7", item: "Tattu R-Line 6S 1300mAh (x2)", condition: "Used", price: 540000 },
];

const RENTALS = [
  { id: "r1", gear: "Ground Station Streamer Pack #1", renter: "@RyuSpeed", dates: "24–27 Jan", deposit: 200000, status: "Reserved" },
  { id: "r2", gear: "HDZero Diversity Capture Kit", renter: "@KestrelFPV", dates: "19–21 Jan", deposit: 200000, status: "Picked Up" },
];

export default function AdminOperationsPage() {
  const [tab, setTab] = useState<"moderation" | "rentals">("moderation");
  const [decisions, setDecisions] = useState<Record<string, "Approved" | "Rejected">>({});
  const [feeType, setFeeType] = useState<"percentage" | "fixed" | "hybrid">("percentage");
  const [feePercent, setFeePercent] = useState(5);
  const [feeFixed, setFeeFixed] = useState(0);
  const [feeSaved, setFeeSaved] = useState(false);
  const [transferred, setTransferred] = useState<Record<string, boolean>>({});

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
              Role: Super Admin
            </span>
          </div>
        </div>

        {/* KPI Grid */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: "Monthly GMV", value: "Rp 18.4M" },
            { label: "Pending Approvals", value: "3", highlight: true },
            { label: "Active Rentals", value: "2" },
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
                Listing Moderation Queue (3)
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
                Streamer Rental Schedule (2)
              </button>
            </div>

            {tab === "moderation" ? (
              <div className="divide-y divide-outline">
                {MODERATION_QUEUE.map((row) => (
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
                          onClick={() => setDecisions((d) => ({ ...d, [row.id]: "Approved" }))}
                          className="px-3 py-1.5 rounded bg-secondary text-on-secondary text-xs font-semibold uppercase cursor-pointer"
                        >
                          Approve
                        </button>
                        <button
                          type="button"
                          onClick={() => setDecisions((d) => ({ ...d, [row.id]: "Rejected" }))}
                          className="px-3 py-1.5 rounded border border-primary text-primary hover:bg-primary hover:text-on-primary text-xs font-semibold uppercase cursor-pointer transition-colors"
                        >
                          Reject
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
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
                    setFeeType(e.target.value as "percentage" | "fixed" | "hybrid");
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
                onClick={() => setFeeSaved(true)}
                className="w-full px-4 py-2.5 rounded bg-primary hover:bg-primary-hover text-on-primary text-xs font-semibold uppercase tracking-wider cursor-pointer"
              >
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

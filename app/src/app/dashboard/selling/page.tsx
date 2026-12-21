"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Plus, X } from "lucide-react";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { cn, formatRupiah } from "@/lib/utils";

const PLATFORM_FEE_PERCENT = 5;

const INITIAL_LISTINGS = [
  { id: "1", title: "T-Motor F60 Pro V 1950KV", condition: "Used", price: 450000, stock: 2, status: "Live" },
  { id: "2", title: 'ImpulseRC Apex 5" Top Plate', condition: "New", price: 320000, stock: 1, status: "Pending Approval" },
  { id: "3", title: "TBS Crossfire Nano RX", condition: "Used", price: 390000, stock: 1, status: "Rejected" },
];

export default function SellerHubPage() {
  const [tab, setTab] = useState<"listings" | "orders" | "payouts">("listings");
  const [modalOpen, setModalOpen] = useState(false);
  const [newPrice, setNewPrice] = useState(500000);
  const [trackingSubmitted, setTrackingSubmitted] = useState(false);

  const feeAmount = Math.round((newPrice * PLATFORM_FEE_PERCENT) / 100);
  const netPayout = Math.max(0, newPrice - feeAmount);

  return (
    <div className="min-h-screen flex flex-col bg-surface">
      <Navbar />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 lg:px-6 py-10 flex flex-col gap-6">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-outline pb-6">
          <div className="flex flex-col gap-1">
            <Link href="/dashboard" className="inline-flex items-center gap-1.5 text-xs uppercase font-semibold text-on-surface-muted hover:text-on-surface mb-1">
              <ArrowLeft className="w-3.5 h-3.5" /> Member Hub
            </Link>
            <h1 className="font-headline text-display-md-mobile lg:text-display-md uppercase text-on-surface">
              MY SELLER HUB
            </h1>
            <p className="text-sm text-on-surface-muted">
              Shipping from: <strong className="text-on-surface">Bandung</strong> • Current Platform Fee: <strong className="text-primary">{PLATFORM_FEE_PERCENT}%</strong>
            </p>
          </div>
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded bg-primary hover:bg-primary-hover text-on-primary text-xs font-semibold uppercase tracking-wider cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Add New Listing
          </button>
        </div>

        {/* Summary */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="rounded-md bg-surface-container border border-outline p-5">
            <p className="text-xs uppercase font-semibold text-on-surface-muted">Active Listings</p>
            <p className="font-headline text-headline-lg tabular-nums mt-1">3</p>
          </div>
          <div className="rounded-md bg-surface-container border border-primary/50 p-5">
            <p className="text-xs uppercase font-semibold text-primary">Orders to Ship</p>
            <p className="font-headline text-headline-lg tabular-nums mt-1">1</p>
          </div>
          <div className="rounded-md bg-surface-container border border-outline p-5">
            <p className="text-xs uppercase font-semibold text-on-surface-muted">Available Payout Balance</p>
            <p className="font-headline text-headline-lg tabular-nums mt-1">Rp 1.250.000</p>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex flex-wrap gap-2">
          {([
            { id: "listings", label: "My Listings (3)" },
            { id: "orders", label: "Incoming Orders (1)" },
            { id: "payouts", label: "Payout History" },
          ] as const).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={cn(
                "px-4 py-2 rounded text-xs font-semibold uppercase tracking-wider cursor-pointer",
                tab === t.id
                  ? "bg-primary text-on-primary"
                  : "bg-surface-container border border-outline text-on-surface-muted"
              )}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Workspace */}
        <section className="rounded-md bg-surface-container border border-outline p-5 overflow-x-auto">
          {tab === "listings" && (
            <table className="w-full text-sm text-left">
              <thead className="text-xs uppercase text-on-surface-muted border-b border-outline">
                <tr>
                  <th className="py-2.5 pr-4">Product</th>
                  <th className="py-2.5 pr-4">Condition</th>
                  <th className="py-2.5 pr-4">Price</th>
                  <th className="py-2.5 pr-4">Stock</th>
                  <th className="py-2.5">Moderation Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline">
                {INITIAL_LISTINGS.map((l) => (
                  <tr key={l.id}>
                    <td className="py-3 pr-4 font-medium text-on-surface">{l.title}</td>
                    <td className="py-3 pr-4 text-on-surface-muted">{l.condition}</td>
                    <td className="py-3 pr-4 tabular-nums">{formatRupiah(l.price)}</td>
                    <td className="py-3 pr-4 tabular-nums">{l.stock}</td>
                    <td className="py-3">
                      <span
                        className={cn(
                          "px-2 py-0.5 rounded-sm text-xs font-semibold uppercase",
                          l.status === "Live" && "bg-secondary text-on-secondary",
                          l.status === "Pending Approval" && "bg-tertiary border border-outline-strong text-on-surface-muted",
                          l.status === "Rejected" && "bg-primary/20 border border-primary/50 text-primary"
                        )}
                      >
                        {l.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {tab === "orders" && (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 py-2">
              <div>
                <p className="font-semibold text-on-surface">ORD-2026-901 • Buyer @KestrelFPV</p>
                <p className="text-xs text-on-surface-muted">
                  T-Motor F60 Pro V 1950KV • JNE Reguler • Jakarta Selatan
                </p>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  placeholder="Input tracking # (Resi)"
                  className="rounded bg-surface border border-outline text-xs px-3 py-2 text-on-surface focus:border-secondary focus:ring-0"
                />
                <button
                  type="button"
                  onClick={() => setTrackingSubmitted(true)}
                  className="px-4 py-2 rounded bg-primary hover:bg-primary-hover text-on-primary text-xs font-semibold uppercase cursor-pointer"
                >
                  {trackingSubmitted ? "Marked Shipped" : "Mark Shipped"}
                </button>
              </div>
            </div>
          )}

          {tab === "payouts" && (
            <table className="w-full text-sm text-left">
              <thead className="text-xs uppercase text-on-surface-muted border-b border-outline">
                <tr>
                  <th className="py-2.5 pr-4">Order</th>
                  <th className="py-2.5 pr-4">Gross</th>
                  <th className="py-2.5 pr-4">Platform Fee ({PLATFORM_FEE_PERCENT}%)</th>
                  <th className="py-2.5 pr-4">Net Payout</th>
                  <th className="py-2.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline">
                <tr>
                  <td className="py-3 pr-4 font-mono text-xs">ORD-2026-840</td>
                  <td className="py-3 pr-4 tabular-nums">Rp 450.000</td>
                  <td className="py-3 pr-4 tabular-nums text-primary">-Rp 22.500</td>
                  <td className="py-3 pr-4 tabular-nums font-semibold">Rp 427.500</td>
                  <td className="py-3">
                    <span className="px-2 py-0.5 rounded-sm bg-tertiary border border-outline-strong text-xs font-semibold uppercase">
                      Transferred (BCA)
                    </span>
                  </td>
                </tr>
              </tbody>
            </table>
          )}
        </section>
      </main>

      {/* Add Listing Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-md bg-surface-container border border-outline p-6 flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <h2 className="font-headline text-headline-md uppercase">Add New Listing</h2>
              <button type="button" onClick={() => setModalOpen(false)} aria-label="Close modal" className="text-on-surface-muted hover:text-on-surface cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-on-surface-muted bg-surface p-2.5 rounded border border-outline">
              New member listings require admin approval before going live on the marketplace.
            </p>
            <input type="text" placeholder="Product title (e.g. DJI O3 Air Unit)" className="rounded bg-surface border border-outline text-sm px-3 py-2.5 text-on-surface focus:border-secondary focus:ring-0" />
            <div className="grid grid-cols-2 gap-3">
              <select className="rounded bg-surface border border-outline text-sm px-3 py-2.5 text-on-surface">
                <option>Used</option>
                <option>New</option>
              </select>
              <input
                type="number"
                value={newPrice}
                onChange={(e) => setNewPrice(Math.max(0, Number(e.target.value) || 0))}
                placeholder="Selling price (Rp)"
                className="rounded bg-surface border border-outline text-sm px-3 py-2.5 text-on-surface tabular-nums"
              />
            </div>

            {/* Live Platform Fee Preview */}
            <div className="rounded bg-surface border border-outline p-4 text-xs flex flex-col gap-1.5">
              <div className="flex justify-between text-on-surface-muted">
                <span>Selling Price</span>
                <span className="tabular-nums text-on-surface">{formatRupiah(newPrice)}</span>
              </div>
              <div className="flex justify-between text-on-surface-muted">
                <span>Platform Service Fee ({PLATFORM_FEE_PERCENT}%)</span>
                <span className="tabular-nums text-primary">-{formatRupiah(feeAmount)}</span>
              </div>
              <div className="flex justify-between pt-2 border-t border-outline font-semibold text-sm text-on-surface">
                <span>Est. Net Payout</span>
                <span className="tabular-nums">{formatRupiah(netPayout)}</span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="w-full px-5 py-3 rounded bg-primary hover:bg-primary-hover text-on-primary text-xs font-semibold uppercase tracking-wider cursor-pointer"
            >
              Submit for Approval
            </button>
          </div>
        </div>
      )}

      <Footer />
    </div>
  );
}

"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ExternalLink, Loader2, RefreshCw, Upload } from "lucide-react";
import { useAuth } from "@/components/auth/auth-context";
import { AdminShell } from "@/components/admin/admin-sub-nav";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { Pagination } from "@/components/ui/pagination";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { uploadStorageImage } from "@/lib/supabase/storage";
import { cn, formatRupiah } from "@/lib/utils";
import type { PayoutStatus, SellerPayout } from "@/types/database";

interface PayoutRow {
  id: string;
  subOrderId: string;
  orderNumber?: string | null;
  sellerCallsign: string;
  bankLabel: string;
  grossAmount: number;
  platformFee: number;
  netAmount: number;
  status: PayoutStatus;
  paidAt?: string | null;
  proofUrl?: string | null;
  isLive?: boolean;
}

const PAYOUTS_PER_PAGE = 10;

export default function AdminPayoutsPage() {
  const { user, profile, loading: authLoading } = useAuth();
  const isAdmin = profile?.role === "admin";
  const supabaseReady = isSupabaseConfigured();

  const [rows, setRows] = useState<PayoutRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [statusFilter, setStatusFilter] = useState<"all" | PayoutStatus>("all");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(PAYOUTS_PER_PAGE);
  const [usingLiveData, setUsingLiveData] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [uploadingId, setUploadingId] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setErrorMsg(null);
    setToast(msg);
    setTimeout(() => setToast((prev) => (prev === msg ? null : prev)), 2500);
  };

  const fetchPayouts = useCallback(async () => {
    if (!isAdmin || !supabaseReady) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("seller_payouts")
        .select("*")
        .order("created_at", { ascending: false });

      if (error) {
        setUsingLiveData(false);
        setErrorMsg(error.message);
        return;
      }

      const payouts = (data ?? []) as SellerPayout[];
      if (payouts.length === 0) {
        setRows([]);
        setUsingLiveData(true);
        return;
      }

      const sellerIds = Array.from(new Set(payouts.map((p) => p.seller_id)));
      const subOrderIds = Array.from(new Set(payouts.map((p) => p.sub_order_id)));

      const [profilesRes, subsRes] = await Promise.all([
        sellerIds.length > 0
          ? supabase
              .from("profiles")
              .select("id, callsign, payout_bank_info")
              .in("id", sellerIds)
          : Promise.resolve({ data: [] }),
        subOrderIds.length > 0
          ? supabase
              .from("sub_orders")
              .select("id, order_id")
              .in("id", subOrderIds)
          : Promise.resolve({ data: [] }),
      ]);

      const orderIds = Array.from(
        new Set(
          ((subsRes.data ?? []) as { id: string; order_id: string }[]).map(
            (s) => s.order_id
          )
        )
      );
      const orderNumberById = new Map<string, string>();
      if (orderIds.length > 0) {
        const { data: ordersData } = await supabase
          .from("orders")
          .select("id, order_number")
          .in("id", orderIds);
        for (const o of (ordersData ?? []) as { id: string; order_number: string }[]) {
          orderNumberById.set(o.id, o.order_number);
        }
      }

      const orderNumberBySubId = new Map<string, string>();
      for (const s of (subsRes.data ?? []) as { id: string; order_id: string }[]) {
        const num = orderNumberById.get(s.order_id);
        if (num) orderNumberBySubId.set(s.id, num);
      }

      const sellerMap = new Map<string, { callsign: string; bank: string }>();
      for (const pr of (profilesRes.data ?? []) as {
        id: string;
        callsign: string;
        payout_bank_info?: {
          bank?: string;
          account_number?: string;
          account_holder?: string;
        }[];
      }[]) {
        const firstBank = pr.payout_bank_info?.[0];
        sellerMap.set(pr.id, {
          callsign: `@${pr.callsign}`,
          bank: firstBank
            ? `${firstBank.bank} • ${firstBank.account_number}${
                firstBank.account_holder ? ` (${firstBank.account_holder})` : ""
              }`
            : "Belum atur rekening",
        });
      }

      setRows(
        payouts.map((p) => ({
          id: p.id,
          subOrderId: p.sub_order_id,
          orderNumber: orderNumberBySubId.get(p.sub_order_id) || null,
          sellerCallsign: sellerMap.get(p.seller_id)?.callsign || "Seller",
          bankLabel: sellerMap.get(p.seller_id)?.bank || "-",
          grossAmount: p.gross_amount,
          platformFee: p.platform_fee,
          netAmount: p.net_amount,
          status: p.payout_status,
          paidAt: p.paid_at,
          proofUrl: p.transfer_proof_url,
          isLive: true,
        }))
      );
      setUsingLiveData(true);
    } finally {
      setLoading(false);
    }
  }, [isAdmin, supabaseReady]);

  useEffect(() => {
    fetchPayouts();
  }, [fetchPayouts]);

  const handleMarkTransferred = async (row: PayoutRow) => {
    if (!row.isLive || !isAdmin || !isSupabaseConfigured()) {
      setErrorMsg("Login sebagai admin dengan Supabase aktif untuk memperbarui status payout.");
      return;
    }

    const supabase = createClient();
    const { error } = await supabase
      .from("seller_payouts")
      .update({ payout_status: "transferred", paid_at: new Date().toISOString() })
      .eq("id", row.id);

    if (error) {
      setErrorMsg(error.message);
      return;
    }
    setRows((prev) =>
      prev.map((r) =>
        r.id === row.id ? { ...r, status: "transferred", paidAt: new Date().toISOString() } : r
      )
    );
    fetch("/api/notifications/event", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        event: "seller_payout",
        payoutId: row.id,
      }),
    }).catch(() => {});
    showToast("Payout berhasil ditandai transferred");
  };

  const handleUploadProof = async (row: PayoutRow, file: File) => {
    if (!row.isLive || !user || !isAdmin || !isSupabaseConfigured()) {
      setErrorMsg("Login sebagai admin dengan Supabase aktif untuk mengunggah bukti transfer.");
      return;
    }
    setUploadingId(row.id);
    setErrorMsg(null);
    try {
      const supabase = createClient();
      const { publicUrl } = await uploadStorageImage("payout-proofs", row.id, file, {
        maxWidth: 1280,
        maxHeight: 1280,
        maxSizeKB: 350,
        upsert: true,
      });

      const { error: updateErr } = await supabase
        .from("seller_payouts")
        .update({ transfer_proof_url: publicUrl })
        .eq("id", row.id);
      if (updateErr) throw updateErr;

      setRows((prev) =>
        prev.map((r) => (r.id === row.id ? { ...r, proofUrl: publicUrl } : r))
      );
      showToast("Bukti transfer tersimpan");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Gagal upload bukti transfer.");
    } finally {
      setUploadingId(null);
    }
  };

  const pendingTotal = rows
    .filter((r) => r.status === "pending")
    .reduce((acc, r) => acc + r.netAmount, 0);

  const visibleRows = rows.filter(
    (r) => statusFilter === "all" || r.status === statusFilter
  );

  return (
    <div className="min-h-screen flex flex-col bg-surface">
      <Navbar />
      <AdminShell>
          {!authLoading && !isAdmin && isSupabaseConfigured() && (
            <div className="rounded-md bg-surface-container border border-primary/60 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <p className="text-sm text-on-surface">
                Mode preview aktif. Login sebagai <strong>admin</strong> untuk memproses pencairan dana seller di Supabase.
              </p>
              <Link href="/login?next=/admin/payouts" className="px-4 py-2 rounded bg-primary text-on-primary text-xs font-semibold uppercase tracking-wider shrink-0 w-fit">
                Login Admin
              </Link>
            </div>
          )}

          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-outline pb-6">
            <div className="flex flex-col gap-1">
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 rounded-sm bg-surface-container border border-outline text-[11px] font-semibold uppercase tracking-wider text-on-surface-muted w-fit">
                  {usingLiveData ? "Supabase Live" : supabaseReady ? "Admin Only" : "Offline"}
                </span>
                {isAdmin && supabaseReady && (
                  <button
                    type="button"
                    onClick={fetchPayouts}
                    disabled={loading}
                    className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-sm bg-surface-container border border-outline text-[11px] font-semibold uppercase text-on-surface-muted hover:text-on-surface cursor-pointer"
                  >
                    <RefreshCw className={cn("w-3 h-3", loading && "animate-spin")} />
                    Refresh
                  </button>
                )}
              </div>
              <h1 className="font-headline text-headline-lg-mobile lg:text-headline-lg uppercase text-on-surface">
                SELLER PAYOUTS QUEUE
              </h1>
              <p className="font-body text-body-md text-on-surface-muted">
                Kelola pencairan saldo bersih seller setelah potongan platform fee otomatis.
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

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-surface-container border border-primary/60 rounded-lg p-5">
              <p className="font-label text-label-sm uppercase text-primary">Pending Payout Total</p>
              <p className="font-headline text-headline-lg tabular-nums mt-1">{formatRupiah(pendingTotal)}</p>
            </div>
            <div className="bg-surface-container border border-outline rounded-lg p-5">
              <p className="font-label text-label-sm uppercase text-on-surface-muted">Pending Transfers</p>
              <p className="font-headline text-headline-lg tabular-nums mt-1">
                {rows.filter((r) => r.status === "pending").length}
              </p>
            </div>
            <div className="bg-surface-container border border-outline rounded-lg p-5">
              <p className="font-label text-label-sm uppercase text-on-surface-muted">Completed</p>
              <p className="font-headline text-headline-lg tabular-nums mt-1">
                {rows.filter((r) => r.status === "transferred").length}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(["all", "pending", "transferred"] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setStatusFilter(f)}
                className={cn(
                  "px-4 py-1.5 rounded-sm font-label text-label-md uppercase tracking-wider cursor-pointer",
                  statusFilter === f
                    ? "bg-primary text-on-primary"
                    : "bg-surface-container border border-outline text-on-surface-muted"
                )}
              >
                {f === "all" ? "Semua" : f === "pending" ? "Pending" : "Transferred"}
              </button>
            ))}
          </div>

          <div className="bg-surface-container border border-outline rounded-lg overflow-x-auto">
            {loading && rows.length === 0 ? (
              <div className="py-12 flex items-center justify-center gap-2 text-sm text-on-surface-muted">
                <Loader2 className="w-4 h-4 animate-spin text-primary" />
                Memuat antrean payout seller...
              </div>
            ) : visibleRows.length === 0 ? (
              <div className="p-10 text-center flex flex-col items-center gap-2 text-sm text-on-surface-muted">
                <p>
                  {rows.length === 0
                    ? "Belum ada antrean payout seller di database."
                    : "Tidak ada payout yang cocok dengan filter ini."}
                </p>
                {rows.length === 0 && (
                  <Link
                    href="/admin/orders"
                    className="mt-1 px-4 py-2 rounded border border-outline-strong hover:border-secondary text-xs font-semibold uppercase tracking-wider text-on-surface"
                  >
                    Generate Payout dari All Orders →
                  </Link>
                )}
              </div>
            ) : (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-outline bg-surface-container-high">
                  <th className="px-6 py-4 font-label text-label-sm uppercase text-on-surface-muted">Seller &amp; Rekening</th>
                  <th className="px-4 py-4 font-label text-label-sm uppercase text-on-surface-muted">Gross</th>
                  <th className="px-4 py-4 font-label text-label-sm uppercase text-on-surface-muted">Platform Fee</th>
                  <th className="px-4 py-4 font-label text-label-sm uppercase text-on-surface-muted">Net Payout</th>
                  <th className="px-6 py-4 font-label text-label-sm uppercase text-on-surface-muted text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline">
                {visibleRows
                  .slice(
                    (Math.min(currentPage, Math.max(1, Math.ceil(visibleRows.length / pageSize))) - 1) *
                      pageSize,
                    Math.min(currentPage, Math.max(1, Math.ceil(visibleRows.length / pageSize))) *
                      pageSize
                  )
                  .map((r) => (
                  <tr key={r.id} className="hover:bg-surface-container-high/50">
                    <td className="px-6 py-4">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-title text-title-md text-on-surface">{r.sellerCallsign}</p>
                        {r.orderNumber && (
                          <Link
                            href={`/orders/status/${encodeURIComponent(r.orderNumber)}`}
                            className="font-mono text-[11px] text-primary hover:underline"
                          >
                            #{r.orderNumber}
                          </Link>
                        )}
                      </div>
                      <p className="text-xs text-on-surface-muted">{r.bankLabel}</p>
                      {r.paidAt && (
                        <p className="text-[11px] text-emerald-400/90 mt-0.5 tabular-nums">
                          Dibayar:{" "}
                          {new Date(r.paidAt).toLocaleString("id-ID", {
                            day: "2-digit",
                            month: "short",
                            year: "numeric",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-4 text-sm tabular-nums whitespace-nowrap">{formatRupiah(r.grossAmount)}</td>
                    <td className="px-4 py-4 text-sm text-primary tabular-nums whitespace-nowrap">-{formatRupiah(r.platformFee)}</td>
                    <td className="px-4 py-4 text-sm font-semibold tabular-nums whitespace-nowrap">{formatRupiah(r.netAmount)}</td>
                    <td className="px-6 py-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        {r.proofUrl && (
                          <a
                            href={r.proofUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-emerald-500/40 bg-emerald-500/15 text-emerald-400 text-[11px] font-semibold uppercase"
                          >
                            <ExternalLink className="w-3 h-3" />
                            Lihat
                          </a>
                        )}
                        <label
                          title="Rekomendasi: min. 800 px, foto/PDF jelas & terbaca"
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-outline-strong hover:border-secondary text-[11px] font-semibold uppercase cursor-pointer"
                        >
                          <Upload className="w-3.5 h-3.5" />
                          <span>{uploadingId === r.id ? "..." : r.proofUrl ? "Ganti Bukti" : "Bukti"}</span>
                          <input
                            type="file"
                            accept="image/*,application/pdf"
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              if (file) handleUploadProof(r, file);
                            }}
                            className="sr-only"
                          />
                        </label>
                        <button
                          type="button"
                          disabled={r.status === "transferred"}
                          onClick={() => handleMarkTransferred(r)}
                          className={cn(
                            "px-3 py-1.5 rounded text-xs font-semibold uppercase cursor-pointer",
                            r.status === "transferred"
                              ? "bg-tertiary text-on-surface-muted cursor-default"
                              : "bg-secondary text-on-secondary hover:bg-white/90"
                          )}
                        >
                          {r.status === "transferred" ? "Transferred" : "Mark Transferred"}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            )}
          </div>
          <Pagination
            currentPage={Math.min(
              currentPage,
              Math.max(1, Math.ceil(visibleRows.length / pageSize))
            )}
            totalItems={visibleRows.length}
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

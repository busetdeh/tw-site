"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Upload } from "lucide-react";
import { useAuth } from "@/components/auth/auth-context";
import { AdminShell } from "@/components/admin/admin-sub-nav";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { uploadStorageImage } from "@/lib/supabase/storage";
import { cn, formatRupiah } from "@/lib/utils";
import type { PayoutStatus, SellerPayout } from "@/types/database";

interface PayoutRow {
  id: string;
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

const DEMO_PAYOUTS: PayoutRow[] = [
  {
    id: "p1",
    sellerCallsign: "@vortexfpv",
    bankLabel: "BCA • 5420 •••• 8821",
    grossAmount: 450000,
    platformFee: 22500,
    netAmount: 427500,
    status: "pending",
  },
  {
    id: "p2",
    sellerCallsign: "@ryuspeed",
    bankLabel: "Mandiri • 1240 •••• 4410",
    grossAmount: 1315000,
    platformFee: 65750,
    netAmount: 1249250,
    status: "pending",
  },
  {
    id: "p3",
    sellerCallsign: "@kestrelfpv",
    bankLabel: "BCA • 8810 •••• 1002",
    grossAmount: 650000,
    platformFee: 32500,
    netAmount: 617500,
    status: "transferred",
    paidAt: "2026-01-18T09:00:00Z",
  },
];

export default function AdminPayoutsPage() {
  const { user, profile, loading: authLoading } = useAuth();
  const isAdmin = profile?.role === "admin";

  const [rows, setRows] = useState<PayoutRow[]>(DEMO_PAYOUTS);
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
    if (!isAdmin || !isSupabaseConfigured()) return;
    const supabase = createClient();
    const { data, error } = await supabase
      .from("seller_payouts")
      .select("*")
      .order("created_at", { ascending: false });

    if (error || !data || data.length === 0) {
      setUsingLiveData(false);
      return;
    }

    const sellerIds = Array.from(new Set((data as SellerPayout[]).map((p) => p.seller_id)));
    const { data: profiles } = await supabase
      .from("profiles")
      .select("id, callsign, payout_bank_info")
      .in("id", sellerIds);

    const sellerMap = new Map<string, { callsign: string; bank: string }>();
    for (const pr of (profiles ?? []) as {
      id: string;
      callsign: string;
      payout_bank_info?: { bank?: string; account_number?: string }[];
    }[]) {
      const firstBank = pr.payout_bank_info?.[0];
      sellerMap.set(pr.id, {
        callsign: `@${pr.callsign}`,
        bank: firstBank ? `${firstBank.bank} • ${firstBank.account_number}` : "Belum atur rekening",
      });
    }

    setRows(
      (data as SellerPayout[]).map((p) => ({
        id: p.id,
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
  }, [isAdmin]);

  useEffect(() => {
    fetchPayouts();
  }, [fetchPayouts]);

  const handleMarkTransferred = async (row: PayoutRow) => {
    if (!row.isLive || !isAdmin || !isSupabaseConfigured()) {
      setRows((prev) =>
        prev.map((r) =>
          r.id === row.id ? { ...r, status: "transferred", paidAt: new Date().toISOString() } : r
        )
      );
      showToast("Payout ditandai selesai (Demo)");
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
      showToast("Bukti transfer disimpan (Demo)");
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
              <span className="px-2 py-0.5 rounded-sm bg-surface-container border border-outline text-[11px] font-semibold uppercase tracking-wider text-on-surface-muted w-fit">
                {usingLiveData ? "Supabase Live" : "Demo Data"}
              </span>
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

          <div className="bg-surface-container border border-outline rounded-lg overflow-x-auto">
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
                {rows.map((r) => (
                  <tr key={r.id} className="hover:bg-surface-container-high/50">
                    <td className="px-6 py-4">
                      <p className="font-title text-title-md text-on-surface">{r.sellerCallsign}</p>
                      <p className="text-xs text-on-surface-muted">{r.bankLabel}</p>
                    </td>
                    <td className="px-4 py-4 text-sm tabular-nums whitespace-nowrap">{formatRupiah(r.grossAmount)}</td>
                    <td className="px-4 py-4 text-sm text-primary tabular-nums whitespace-nowrap">-{formatRupiah(r.platformFee)}</td>
                    <td className="px-4 py-4 text-sm font-semibold tabular-nums whitespace-nowrap">{formatRupiah(r.netAmount)}</td>
                    <td className="px-6 py-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        <label className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-outline-strong hover:border-secondary text-[11px] font-semibold uppercase cursor-pointer">
                          <Upload className="w-3.5 h-3.5" />
                          <span>{uploadingId === r.id ? "..." : r.proofUrl ? "Proof Saved" : "Bukti"}</span>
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
          </div>
      </AdminShell>

      <Footer />
    </div>
  );
}

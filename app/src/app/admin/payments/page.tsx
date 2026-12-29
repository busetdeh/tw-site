"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  AlertTriangle,
  Building2,
  Camera,
  Loader2,
  Plus,
  QrCode,
  RefreshCw,
  Save,
  Trash2,
  X,
} from "lucide-react";
import { useAuth } from "@/components/auth/auth-context";
import { AdminShell } from "@/components/admin/admin-sub-nav";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { uploadStorageImage } from "@/lib/supabase/storage";
import { cn } from "@/lib/utils";
import type { ManualBankAccount, PaymentSettings } from "@/types/database";

const DEFAULT_QRIS_INSTRUCTIONS =
  "Scan kode QRIS di atas menggunakan mobile banking atau e-wallet Anda sesuai total tagihan, lalu lakukan konfirmasi.";
const DEFAULT_TRANSFER_INSTRUCTIONS =
  "Transfer sesuai total tagihan ke salah satu rekening resmi Throttle Warriors di atas, lalu kirim bukti transfer ke WhatsApp Admin.";

export default function AdminPaymentSettingsPage() {
  const { user, profile, loading: authLoading } = useAuth();
  const isAdmin = profile?.role === "admin";
  const supabaseReady = isSupabaseConfigured();

  const [usingLiveData, setUsingLiveData] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploadingQr, setUploadingQr] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // QRIS state
  const [qrisEnabled, setQrisEnabled] = useState(true);
  const [qrisLabel, setQrisLabel] = useState("QRIS Throttle Warriors");
  const [qrisImageUrl, setQrisImageUrl] = useState("");
  const [savedQrisImageUrl, setSavedQrisImageUrl] = useState("");
  const [qrisInstructions, setQrisInstructions] = useState(
    DEFAULT_QRIS_INSTRUCTIONS
  );

  // Manual transfer state
  const [manualEnabled, setManualEnabled] = useState(true);
  const [accounts, setAccounts] = useState<ManualBankAccount[]>([]);
  const [transferInstructions, setTransferInstructions] = useState(
    DEFAULT_TRANSFER_INSTRUCTIONS
  );
  const [confirmWa, setConfirmWa] = useState("");

  // Add bank form
  const [newBank, setNewBank] = useState("BCA");
  const [newNumber, setNewNumber] = useState("");
  const [newHolder, setNewHolder] = useState("");
  const [newNotes, setNewNotes] = useState("");

  const showToast = (msg: string) => {
    setErrorMsg(null);
    setToast(msg);
    setTimeout(() => setToast((prev) => (prev === msg ? null : prev)), 3000);
  };

  const fetchSettings = useCallback(async () => {
    if (!supabaseReady) return;
    setRefreshing(true);
    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("payment_settings")
        .select("*")
        .eq("id", "global")
        .maybeSingle();

      if (error) {
        setUsingLiveData(false);
        return;
      }

      if (data) {
        const s = data as PaymentSettings;
        setQrisEnabled(Boolean(s.qris_enabled));
        setQrisLabel(s.qris_label || "QRIS Throttle Warriors");
        const initialQrisUrl = s.qris_image_url || "";
        setQrisImageUrl(initialQrisUrl);
        setSavedQrisImageUrl(initialQrisUrl);
        setQrisInstructions(s.qris_instructions || DEFAULT_QRIS_INSTRUCTIONS);
        setManualEnabled(Boolean(s.manual_transfer_enabled));
        setAccounts(
          Array.isArray(s.manual_transfer_accounts)
            ? s.manual_transfer_accounts
            : []
        );
        setTransferInstructions(
          s.manual_transfer_instructions || DEFAULT_TRANSFER_INSTRUCTIONS
        );
        setConfirmWa(s.confirmation_whatsapp || "");
      }
      setUsingLiveData(true);
    } finally {
      setRefreshing(false);
    }
  }, [supabaseReady]);

  useEffect(() => {
    fetchSettings();
  }, [fetchSettings]);

  const cleanupR2QrisImage = async (imageUrl: string) => {
    if (!imageUrl || !imageUrl.startsWith("http")) return;
    await fetch("/api/admin/payments/qris", {
      method: "DELETE",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ imageUrl }),
    }).catch(() => null);
  };

  const handleUploadQris = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !user) return;

    if (!isAdmin) {
      setErrorMsg("Hanya admin yang dapat mengunggah gambar QRIS.");
      return;
    }

    if (!supabaseReady || !usingLiveData) {
      setQrisImageUrl(URL.createObjectURL(file));
      showToast("Preview QRIS dipasang (Demo)");
      return;
    }

    const previousUnsavedUrl =
      qrisImageUrl && qrisImageUrl !== savedQrisImageUrl ? qrisImageUrl : "";

    setUploadingQr(true);
    setErrorMsg(null);
    try {
      const { publicUrl } = await uploadStorageImage("payments", "qris", file, {
        maxWidth: 1000,
        maxHeight: 1000,
        quality: 0.9,
      });
      setQrisImageUrl(publicUrl);
      if (previousUnsavedUrl && previousUnsavedUrl !== publicUrl) {
        await cleanupR2QrisImage(previousUnsavedUrl);
      }
      showToast("Gambar QRIS berhasil diunggah ke Cloudflare R2 — klik Simpan");
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "Gagal mengunggah gambar QRIS ke Cloudflare R2."
      );
    } finally {
      setUploadingQr(false);
    }
  };

  const handleAddAccount = (e: React.FormEvent) => {
    e.preventDefault();
    const num = newNumber.trim();
    const holder = newHolder.trim();
    if (!num || !holder) return;

    setAccounts((prev) => [
      ...prev,
      {
        id: `bank-${Date.now()}`,
        bank: newBank.trim() || "Bank",
        account_number: num,
        account_holder: holder,
        notes: newNotes.trim() || undefined,
      },
    ]);
    setNewNumber("");
    setNewHolder("");
    setNewNotes("");
    showToast("Rekening ditambahkan — jangan lupa klik Simpan");
  };

  const handleRemoveAccount = (id: string) => {
    setAccounts((prev) => prev.filter((a) => a.id !== id));
  };

  const handleSave = async () => {
    if (!isAdmin || !user || !supabaseReady || !usingLiveData) {
      showToast("Jalankan migration 20261223_payment_settings.sql dulu.");
      return;
    }

    const nextQrisUrl = qrisImageUrl.trim();
    const oldQrisUrl = savedQrisImageUrl.trim();

    setSaving(true);
    setErrorMsg(null);
    try {
      const supabase = createClient();
      const { error } = await supabase.from("payment_settings").upsert({
        id: "global",
        qris_enabled: qrisEnabled,
        qris_label: qrisLabel.trim() || "QRIS Throttle Warriors",
        qris_image_url: nextQrisUrl || null,
        qris_instructions:
          qrisInstructions.trim() || DEFAULT_QRIS_INSTRUCTIONS,
        manual_transfer_enabled: manualEnabled,
        manual_transfer_accounts: accounts,
        manual_transfer_instructions:
          transferInstructions.trim() || DEFAULT_TRANSFER_INSTRUCTIONS,
        confirmation_whatsapp: confirmWa.trim() || null,
        updated_by: user.id,
        updated_at: new Date().toISOString(),
      });

      if (error) throw error;
      setSavedQrisImageUrl(nextQrisUrl);
      if (oldQrisUrl && oldQrisUrl !== nextQrisUrl) {
        await cleanupR2QrisImage(oldQrisUrl);
      }
      showToast("Pengaturan QRIS & Transfer Manual tersimpan!");
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Gagal menyimpan pengaturan pembayaran."
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-surface">
      <Navbar />
      <AdminShell>
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-outline pb-6">
          <div className="flex flex-col gap-1">
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded-sm bg-surface-container border border-outline text-[10px] font-semibold uppercase tracking-wider text-on-surface-muted">
                {usingLiveData ? "Supabase Live" : "Preview / Demo"}
              </span>
              {!authLoading && !isAdmin && (
                <span className="px-2 py-0.5 rounded-sm bg-amber-500/15 border border-amber-500/40 text-[10px] font-semibold uppercase text-amber-400">
                  Admin Only
                </span>
              )}
            </div>
            <h1 className="font-headline text-headline-lg-mobile lg:text-headline-lg uppercase text-on-surface">
              PAYMENT SETTINGS
            </h1>
            <p className="text-sm text-on-surface-muted">
              Atur gambar QRIS dan daftar rekening transfer manual yang ditampilkan kepada pembeli saat checkout.
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Link
              href="/checkout"
              className="px-3 py-2 rounded border border-outline-strong hover:border-secondary text-xs font-semibold uppercase tracking-wider text-on-surface"
            >
              Preview Checkout
            </Link>
            <button
              type="button"
              onClick={fetchSettings}
              aria-label="Refresh payment settings"
              className="inline-flex items-center justify-center w-9 h-9 rounded border border-outline bg-surface-container hover:border-outline-strong text-on-surface-muted hover:text-on-surface cursor-pointer"
            >
              <RefreshCw
                className={cn("w-4 h-4", refreshing && "animate-spin")}
              />
            </button>
          </div>
        </div>

        {!usingLiveData && (
          <div className="p-3 rounded bg-amber-500/10 border border-amber-500/40 text-xs text-amber-300 flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>
              Jalankan migration{" "}
              <code className="font-mono">20261223_payment_settings.sql</code>{" "}
              di Supabase SQL Editor agar pengaturan QRIS &amp; rekening tersimpan live.
            </span>
          </div>
        )}

        {toast && (
          <div className="px-4 py-2 rounded bg-secondary text-on-secondary text-xs font-semibold uppercase tracking-wider w-fit">
            {toast}
          </div>
        )}
        {errorMsg && (
          <div className="p-3 rounded bg-surface-container border border-primary/60 text-sm text-primary">
            {errorMsg}
          </div>
        )}

        {/* 1. QRIS Section */}
        <section className="p-5 lg:p-6 rounded-lg bg-surface-container border border-outline flex flex-col gap-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-outline pb-4">
            <div className="flex items-center gap-2.5">
              <QrCode className="w-5 h-5 text-primary" />
              <div>
                <h2 className="font-headline text-headline-sm uppercase text-on-surface">
                  Pembayaran QRIS
                </h2>
                <p className="text-xs text-on-surface-muted">
                  Tampilkan kode QRIS resmi Throttle Warriors di halaman checkout &amp; invoice.
                </p>
              </div>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={qrisEnabled}
              onClick={() => setQrisEnabled((prev) => !prev)}
              className={cn(
                "inline-flex items-center gap-2 px-4 py-2 rounded border text-xs font-semibold uppercase tracking-wider cursor-pointer w-fit",
                qrisEnabled
                  ? "bg-emerald-500/15 border-emerald-500/50 text-emerald-400"
                  : "bg-surface-deep border-outline text-on-surface-muted"
              )}
            >
              <span
                className={cn(
                  "w-2 h-2 rounded-full",
                  qrisEnabled ? "bg-emerald-400" : "bg-on-surface-muted"
                )}
              />
              {qrisEnabled ? "QRIS Aktif" : "QRIS Nonaktif"}
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
            <div className="md:col-span-4 flex flex-col gap-2">
              <div className="relative aspect-square w-full max-w-[220px] rounded-md overflow-hidden border border-outline-strong bg-surface-deep flex items-center justify-center">
                {qrisImageUrl ? (
                  <>
                    <Image
                      src={qrisImageUrl}
                      alt="Preview QRIS"
                      fill
                      sizes="220px"
                      unoptimized={
                        qrisImageUrl.startsWith("http") ||
                        qrisImageUrl.startsWith("blob:")
                      }
                      className="object-contain bg-white p-2"
                    />
                    <button
                      type="button"
                      onClick={() => setQrisImageUrl("")}
                      aria-label="Hapus gambar QRIS"
                      className="absolute top-2 right-2 p-1 rounded-full bg-black/75 text-white hover:bg-primary cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </>
                ) : (
                  <QrCode className="w-12 h-12 text-on-surface-muted/40" />
                )}
              </div>

              <label className="inline-flex items-center justify-center gap-2 px-3 py-2 rounded border border-outline-strong hover:border-secondary text-xs font-semibold uppercase tracking-wider text-on-surface cursor-pointer w-full max-w-[220px]">
                {uploadingQr ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Camera className="w-3.5 h-3.5" />
                )}
                {uploadingQr
                  ? "Mengunggah..."
                  : qrisImageUrl
                    ? "Ganti Gambar QRIS"
                    : "Upload QRIS"}
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleUploadQris}
                  disabled={uploadingQr}
                  className="sr-only"
                />
              </label>
              <p className="text-[11px] text-on-surface-muted max-w-[220px]">
                Rekomendasi: <strong className="text-on-surface">800 × 800 px</strong> (1:1, tajam &amp; mudah discan). Upload disimpan ke Cloudflare R2 (<code className="font-mono">payments/qris</code>).
              </p>
            </div>

            <div className="md:col-span-8 flex flex-col gap-4">
              <div className="flex flex-col gap-1">
                <label
                  htmlFor="qris-label"
                  className="font-label text-label-sm uppercase text-on-surface-muted"
                >
                  Nama Merchant / Label QRIS
                </label>
                <input
                  id="qris-label"
                  type="text"
                  value={qrisLabel}
                  onChange={(e) => setQrisLabel(e.target.value)}
                  placeholder="cth: QRIS Throttle Warriors"
                  className="rounded bg-surface-deep border border-outline focus:border-secondary focus:ring-0 text-sm text-on-surface px-3 py-2"
                />
              </div>

              <div className="flex flex-col gap-1">
                <label
                  htmlFor="qris-instructions"
                  className="font-label text-label-sm uppercase text-on-surface-muted"
                >
                  Instruksi Pembayaran QRIS
                </label>
                <textarea
                  id="qris-instructions"
                  rows={3}
                  value={qrisInstructions}
                  onChange={(e) => setQrisInstructions(e.target.value)}
                  className="rounded bg-surface-deep border border-outline focus:border-secondary focus:ring-0 text-sm text-on-surface px-3 py-2"
                />
              </div>
            </div>
          </div>
        </section>

        {/* 2. Manual Transfer Section */}
        <section className="p-5 lg:p-6 rounded-lg bg-surface-container border border-outline flex flex-col gap-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-outline pb-4">
            <div className="flex items-center gap-2.5">
              <Building2 className="w-5 h-5 text-primary" />
              <div>
                <h2 className="font-headline text-headline-sm uppercase text-on-surface">
                  Transfer Manual (Rekening Bank)
                </h2>
                <p className="text-xs text-on-surface-muted">
                  Tambahkan 1 atau lebih rekening tujuan transfer resmi.
                </p>
              </div>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={manualEnabled}
              onClick={() => setManualEnabled((prev) => !prev)}
              className={cn(
                "inline-flex items-center gap-2 px-4 py-2 rounded border text-xs font-semibold uppercase tracking-wider cursor-pointer w-fit",
                manualEnabled
                  ? "bg-emerald-500/15 border-emerald-500/50 text-emerald-400"
                  : "bg-surface-deep border-outline text-on-surface-muted"
              )}
            >
              <span
                className={cn(
                  "w-2 h-2 rounded-full",
                  manualEnabled ? "bg-emerald-400" : "bg-on-surface-muted"
                )}
              />
              {manualEnabled ? "Transfer Aktif" : "Transfer Nonaktif"}
            </button>
          </div>

          {/* Account List */}
          {accounts.length === 0 ? (
            <p className="text-xs text-on-surface-muted py-4 text-center rounded border border-dashed border-outline">
              Belum ada rekening transfer manual ditambahkan.
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {accounts.map((acc) => (
                <div
                  key={acc.id}
                  className="p-4 rounded-md bg-surface-deep border border-outline flex items-start justify-between gap-3"
                >
                  <div className="flex flex-col gap-0.5 min-w-0">
                    <span className="text-xs font-semibold uppercase tracking-wider text-primary">
                      {acc.bank}
                    </span>
                    <span className="font-title text-base text-on-surface tabular-nums">
                      {acc.account_number}
                    </span>
                    <span className="text-xs text-on-surface-muted">
                      a.n. {acc.account_holder}
                    </span>
                    {acc.notes && (
                      <span className="text-[11px] text-on-surface-muted/80 pt-0.5">
                        {acc.notes}
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRemoveAccount(acc.id)}
                    aria-label={`Hapus rekening ${acc.bank}`}
                    className="p-1.5 rounded border border-outline hover:border-primary text-on-surface-muted hover:text-primary cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Add Bank Account Form */}
          <form
            onSubmit={handleAddAccount}
            className="border-t border-outline pt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2 items-end"
          >
            <div className="flex flex-col gap-1">
              <label className="font-label text-label-sm uppercase text-on-surface-muted">
                Bank
              </label>
              <select
                value={newBank}
                onChange={(e) => setNewBank(e.target.value)}
                className="rounded bg-surface-deep border border-outline focus:border-secondary focus:ring-0 text-sm text-on-surface px-3 py-2"
              >
                <option value="BCA">BCA</option>
                <option value="Mandiri">Mandiri</option>
                <option value="BNI">BNI</option>
                <option value="BRI">BRI</option>
                <option value="BSI">BSI</option>
                <option value="Permata">Permata</option>
                <option value="Jago">Bank Jago</option>
                <option value="SeaBank">SeaBank</option>
              </select>
            </div>
            <div className="flex flex-col gap-1">
              <label className="font-label text-label-sm uppercase text-on-surface-muted">
                No. Rekening
              </label>
              <input
                type="text"
                required
                value={newNumber}
                onChange={(e) => setNewNumber(e.target.value)}
                placeholder="cth: 1234567890"
                className="rounded bg-surface-deep border border-outline focus:border-secondary focus:ring-0 text-sm text-on-surface px-3 py-2 tabular-nums"
              />
            </div>
            <div className="flex flex-col gap-1">
              <label className="font-label text-label-sm uppercase text-on-surface-muted">
                Atas Nama
              </label>
              <input
                type="text"
                required
                value={newHolder}
                onChange={(e) => setNewHolder(e.target.value)}
                placeholder="Nama pemilik rekening"
                className="rounded bg-surface-deep border border-outline focus:border-secondary focus:ring-0 text-sm text-on-surface px-3 py-2"
              />
            </div>
            <div className="flex flex-col gap-1">
              <label className="font-label text-label-sm uppercase text-on-surface-muted">
                Catatan (Opsional)
              </label>
              <input
                type="text"
                value={newNotes}
                onChange={(e) => setNewNotes(e.target.value)}
                placeholder="cth: Cabang Jaksel"
                className="rounded bg-surface-deep border border-outline focus:border-secondary focus:ring-0 text-sm text-on-surface px-3 py-2"
              />
            </div>
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 min-h-[40px] rounded border border-secondary text-on-surface hover:bg-secondary hover:text-on-secondary text-xs font-semibold uppercase tracking-wider cursor-pointer transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              Tambah
            </button>
          </form>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-outline">
            <div className="flex flex-col gap-1">
              <label
                htmlFor="transfer-instructions"
                className="font-label text-label-sm uppercase text-on-surface-muted"
              >
                Instruksi Transfer Manual
              </label>
              <textarea
                id="transfer-instructions"
                rows={3}
                value={transferInstructions}
                onChange={(e) => setTransferInstructions(e.target.value)}
                className="rounded bg-surface-deep border border-outline focus:border-secondary focus:ring-0 text-sm text-on-surface px-3 py-2"
              />
            </div>
            <div className="flex flex-col gap-1">
              <label
                htmlFor="confirm-wa"
                className="font-label text-label-sm uppercase text-on-surface-muted"
              >
                WhatsApp Konfirmasi Pembayaran
              </label>
              <input
                id="confirm-wa"
                type="tel"
                value={confirmWa}
                onChange={(e) => setConfirmWa(e.target.value)}
                placeholder="cth: 6281234567890"
                className="rounded bg-surface-deep border border-outline focus:border-secondary focus:ring-0 text-sm text-on-surface px-3 py-2 tabular-nums"
              />
              <p className="text-[11px] text-on-surface-muted">
                Gunakan format kode negara tanpa `+` (contoh: `62812...`) agar tombol konfirmasi WA langsung aktif di halaman order receipt.
              </p>
            </div>
          </div>
        </section>

        <div className="flex justify-end">
          <button
            type="button"
            disabled={saving || uploadingQr}
            onClick={handleSave}
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded bg-primary hover:bg-primary-hover disabled:opacity-60 text-on-primary text-xs font-semibold uppercase tracking-wider cursor-pointer transition-colors"
          >
            {saving ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Save className="w-4 h-4" />
            )}
            Simpan Pengaturan Pembayaran
          </button>
        </div>
      </AdminShell>
      <Footer />
    </div>
  );
}

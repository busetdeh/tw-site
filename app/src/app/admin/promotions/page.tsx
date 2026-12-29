"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  Camera,
  Eye,
  Loader2,
  Megaphone,
  Pencil,
  Plus,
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
import {
  deleteStorageRecord,
  uploadUserImage,
} from "@/lib/supabase/storage";
import { cn } from "@/lib/utils";
import type { Promotion } from "@/types/database";

const EMPTY_FORM = {
  title: "",
  subtitle: "",
  badge_text: "PROMO",
  image_url: "",
  cta_label: "Lihat Promo",
  cta_href: "/shop",
  promo_code: "",
  show_as_highlight: true,
  show_as_popup: false,
  is_active: true,
  starts_at: "",
  ends_at: "",
  sort_order: 0,
};

function toDateInput(val: string | null): string {
  if (!val) return "";
  return val.slice(0, 10);
}

export default function AdminPromotionsPage() {
  const { user, profile, loading: authLoading } = useAuth();
  const isAdmin = profile?.role === "admin";
  const supabaseReady = isSupabaseConfigured();

  const [items, setItems] = useState<Promotion[]>([]);
  const [usingLiveData, setUsingLiveData] = useState(false);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [previewPromo, setPreviewPromo] = useState<Promotion | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setErrorMsg(null);
    setToast(msg);
    setTimeout(() => setToast((prev) => (prev === msg ? null : prev)), 3000);
  };

  const fetchPromotions = useCallback(async () => {
    if (!supabaseReady || !isAdmin) return;
    setLoading(true);
    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("promotions")
        .select("*")
        .order("sort_order", { ascending: true })
        .order("created_at", { ascending: false });

      if (error) {
        setUsingLiveData(false);
        return;
      }
      setItems((data ?? []) as Promotion[]);
      setUsingLiveData(true);
    } finally {
      setLoading(false);
    }
  }, [supabaseReady, isAdmin]);

  useEffect(() => {
    fetchPromotions();
  }, [fetchPromotions]);

  const openCreate = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setFormOpen(true);
    setErrorMsg(null);
  };

  const openEdit = (promo: Promotion) => {
    setEditingId(promo.id);
    setForm({
      title: promo.title,
      subtitle: promo.subtitle || "",
      badge_text: promo.badge_text || "PROMO",
      image_url: promo.image_url || "",
      cta_label: promo.cta_label || "Lihat Promo",
      cta_href: promo.cta_href || "/shop",
      promo_code: promo.promo_code || "",
      show_as_highlight: Boolean(promo.show_as_highlight),
      show_as_popup: Boolean(promo.show_as_popup),
      is_active: Boolean(promo.is_active),
      starts_at: toDateInput(promo.starts_at),
      ends_at: toDateInput(promo.ends_at),
      sort_order: promo.sort_order ?? 0,
    });
    setFormOpen(true);
    setErrorMsg(null);
  };

  const handleUploadImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !user) return;

    if (!supabaseReady || !usingLiveData) {
      setForm((prev) => ({ ...prev, image_url: URL.createObjectURL(file) }));
      showToast("Preview gambar dipasang (Demo)");
      return;
    }

    setUploading(true);
    setErrorMsg(null);
    try {
      const { publicUrl } = await uploadUserImage("gallery", user.id, file, {
        maxWidth: 1400,
        maxHeight: 1400,
        quality: 0.85,
      });
      setForm((prev) => ({ ...prev, image_url: publicUrl }));
      showToast("Gambar promo berhasil diunggah ke Cloudflare R2");
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Gagal mengunggah gambar promo."
      );
    } finally {
      setUploading(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) {
      setErrorMsg("Judul promo wajib diisi.");
      return;
    }
    if (!isAdmin || !supabaseReady || !usingLiveData) {
      showToast("Jalankan migration 20261227_promotions.sql di Supabase dulu.");
      return;
    }

    setSaving(true);
    setErrorMsg(null);
    try {
      const supabase = createClient();
      const payload = {
        title: form.title.trim(),
        subtitle: form.subtitle.trim() || null,
        badge_text: form.badge_text.trim() || "PROMO",
        image_url: form.image_url.trim() || null,
        cta_label: form.cta_label.trim() || "Lihat Promo",
        cta_href: form.cta_href.trim() || "/shop",
        promo_code: form.promo_code.trim() || null,
        show_as_highlight: form.show_as_highlight,
        show_as_popup: form.show_as_popup,
        is_active: form.is_active,
        starts_at: form.starts_at
          ? new Date(`${form.starts_at}T00:00:00+07:00`).toISOString()
          : null,
        ends_at: form.ends_at
          ? new Date(`${form.ends_at}T23:59:59+07:00`).toISOString()
          : null,
        sort_order: Number(form.sort_order) || 0,
      };

      const { error } = editingId
        ? await supabase.from("promotions").update(payload).eq("id", editingId)
        : await supabase.from("promotions").insert(payload);

      if (error) throw error;
      setFormOpen(false);
      setEditingId(null);
      setForm(EMPTY_FORM);
      showToast(editingId ? "Promo berhasil diperbarui!" : "Promo baru berhasil ditambahkan!");
      fetchPromotions();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Gagal menyimpan promo."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (promo: Promotion) => {
    if (!window.confirm(`Hapus promo "${promo.title}"?`)) return;
    setErrorMsg(null);
    try {
      if (promo.image_url && promo.image_url.startsWith("http")) {
        await deleteStorageRecord("promotions", promo.id);
      } else {
        const supabase = createClient();
        const { error } = await supabase
          .from("promotions")
          .delete()
          .eq("id", promo.id);
        if (error) throw error;
      }
      showToast("Promo dihapus");
      fetchPromotions();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Gagal menghapus promo."
      );
    }
  };

  const handleToggleField = async (
    promo: Promotion,
    field: "is_active" | "show_as_highlight" | "show_as_popup"
  ) => {
    const supabase = createClient();
    const nextVal = !promo[field];
    const { error } = await supabase
      .from("promotions")
      .update({ [field]: nextVal })
      .eq("id", promo.id);
    if (error) {
      setErrorMsg(error.message);
      return;
    }
    setItems((prev) =>
      prev.map((p) => (p.id === promo.id ? { ...p, [field]: nextVal } : p))
    );
  };

  return (
    <div className="min-h-screen flex flex-col bg-surface">
      <Navbar />
      <AdminShell>
        {!authLoading && !isAdmin && supabaseReady && (
          <div className="rounded-md bg-surface-container border border-primary/60 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-sm text-on-surface">
              Login sebagai <strong>admin</strong> untuk mengelola Highlight Promotion &amp; Popup Homepage.
            </p>
            <Link
              href="/login?next=/admin/promotions"
              className="px-4 py-2 rounded bg-primary text-on-primary text-xs font-semibold uppercase tracking-wider shrink-0 w-fit"
            >
              Login Admin
            </Link>
          </div>
        )}

        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-outline pb-6">
          <div className="flex flex-col gap-1">
            <div className="flex items-center gap-2 mb-1">
              <span className="px-2 py-0.5 rounded-sm bg-surface-container border border-outline text-[10px] font-semibold uppercase tracking-wider text-on-surface-muted">
                {usingLiveData ? "Supabase Live" : "Migration Needed"}
              </span>
              {isAdmin && (
                <button
                  type="button"
                  onClick={fetchPromotions}
                  disabled={loading}
                  className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-sm bg-surface-container border border-outline text-[10px] font-semibold uppercase text-on-surface-muted hover:text-on-surface cursor-pointer"
                >
                  <RefreshCw className={cn("w-3 h-3", loading && "animate-spin")} />
                  Refresh
                </button>
              )}
            </div>
            <h1 className="font-headline text-headline-lg-mobile lg:text-headline-lg uppercase text-on-surface">
              PROMOTIONS &amp; POPUP
            </h1>
            <p className="text-sm text-on-surface-muted">
              Kelola banner Highlight Promotion dan modal Popup yang tampil di homepage.
            </p>
          </div>

          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded bg-primary hover:bg-primary-hover text-on-primary text-xs font-semibold uppercase tracking-wider cursor-pointer w-fit shrink-0"
          >
            <Plus className="w-4 h-4" />
            Tambah Promo
          </button>
        </div>

        {!usingLiveData && (
          <div className="p-3 rounded bg-amber-500/10 border border-amber-500/40 text-xs text-amber-300">
            Jalankan migration <code className="font-mono">20261227_promotions.sql</code> di Supabase SQL Editor agar fitur promo aktif live.
          </div>
        )}

        {toast && (
          <div className="px-4 py-2 rounded bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 text-xs font-semibold">
            {toast}
          </div>
        )}
        {errorMsg && (
          <div className="p-3 rounded bg-primary/15 border border-primary/50 text-xs text-primary">
            {errorMsg}
          </div>
        )}

        {/* Create / Edit Form */}
        {formOpen && (
          <form
            onSubmit={handleSave}
            className="rounded-lg bg-surface-container border border-primary/50 p-5 sm:p-6 flex flex-col gap-5"
          >
            <div className="flex items-center justify-between gap-2 border-b border-outline pb-3">
              <h2 className="font-headline text-headline-sm uppercase text-on-surface">
                {editingId ? "Edit Promo" : "Tambah Promo Baru"}
              </h2>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="p-1.5 rounded border border-outline text-on-surface-muted hover:text-on-surface cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
              {/* Image Upload */}
              <div className="md:col-span-4 flex flex-col gap-2">
                <div className="relative aspect-[16/10] rounded-md overflow-hidden border border-outline-strong bg-surface-deep flex items-center justify-center">
                  {form.image_url ? (
                    <>
                      <Image
                        src={form.image_url}
                        alt="Preview Promo"
                        fill
                        sizes="300px"
                        unoptimized
                        className="object-cover"
                      />
                      <button
                        type="button"
                        onClick={() => setForm((prev) => ({ ...prev, image_url: "" }))}
                        className="absolute top-2 right-2 p-1 rounded-full bg-black/75 text-white hover:bg-primary cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </>
                  ) : (
                    <Megaphone className="w-10 h-10 text-on-surface-muted/40" />
                  )}
                </div>
                <label className="inline-flex items-center justify-center gap-2 px-3 py-2 rounded border border-outline-strong hover:border-secondary text-xs font-semibold uppercase tracking-wider text-on-surface cursor-pointer">
                  {uploading ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Camera className="w-3.5 h-3.5" />
                  )}
                  {uploading ? "Mengunggah..." : "Upload Gambar Promo"}
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={handleUploadImage}
                    disabled={uploading}
                    className="sr-only"
                  />
                </label>
                <p className="text-[11px] text-on-surface-muted">
                  Rekomendasi: <strong className="text-on-surface">1200 × 675 px</strong> (rasio 16:9 landscape) • JPG/PNG/WebP.
                </p>
              </div>

              {/* Fields */}
              <div className="md:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <label className="sm:col-span-2 flex flex-col gap-1 text-xs font-semibold uppercase text-on-surface-muted">
                  Judul Promo *
                  <input
                    type="text"
                    required
                    value={form.title}
                    onChange={(e) => setForm((prev) => ({ ...prev, title: e.target.value }))}
                    placeholder="cth: Diskon Akhir Tahun Gear FPV 20%"
                    className="rounded bg-surface-deep border border-outline text-sm text-on-surface px-3 py-2 focus:border-secondary focus:ring-0"
                  />
                </label>
                <label className="sm:col-span-2 flex flex-col gap-1 text-xs font-semibold uppercase text-on-surface-muted">
                  Deskripsi Singkat
                  <textarea
                    rows={2}
                    value={form.subtitle}
                    onChange={(e) => setForm((prev) => ({ ...prev, subtitle: e.target.value }))}
                    placeholder="cth: Berlaku untuk pembelian official merch & sewa gear."
                    className="rounded bg-surface-deep border border-outline text-sm text-on-surface px-3 py-2 focus:border-secondary focus:ring-0"
                  />
                </label>
                <label className="flex flex-col gap-1 text-xs font-semibold uppercase text-on-surface-muted">
                  Badge
                  <input
                    type="text"
                    value={form.badge_text}
                    onChange={(e) => setForm((prev) => ({ ...prev, badge_text: e.target.value }))}
                    placeholder="PROMO / FLASH SALE"
                    className="rounded bg-surface-deep border border-outline text-sm text-on-surface px-3 py-2 focus:border-secondary focus:ring-0"
                  />
                </label>
                <label className="flex flex-col gap-1 text-xs font-semibold uppercase text-on-surface-muted">
                  Kode Promo (Opsional)
                  <input
                    type="text"
                    value={form.promo_code}
                    onChange={(e) => setForm((prev) => ({ ...prev, promo_code: e.target.value.toUpperCase() }))}
                    placeholder="TWYEAREND"
                    className="rounded bg-surface-deep border border-outline text-sm font-mono text-on-surface px-3 py-2 focus:border-secondary focus:ring-0"
                  />
                </label>
                <label className="flex flex-col gap-1 text-xs font-semibold uppercase text-on-surface-muted">
                  Teks Tombol CTA
                  <input
                    type="text"
                    value={form.cta_label}
                    onChange={(e) => setForm((prev) => ({ ...prev, cta_label: e.target.value }))}
                    placeholder="Lihat Promo"
                    className="rounded bg-surface-deep border border-outline text-sm text-on-surface px-3 py-2 focus:border-secondary focus:ring-0"
                  />
                </label>
                <label className="flex flex-col gap-1 text-xs font-semibold uppercase text-on-surface-muted">
                  Link Tujuan CTA
                  <input
                    type="text"
                    value={form.cta_href}
                    onChange={(e) => setForm((prev) => ({ ...prev, cta_href: e.target.value }))}
                    placeholder="/shop atau /rentals"
                    className="rounded bg-surface-deep border border-outline text-sm text-on-surface px-3 py-2 focus:border-secondary focus:ring-0"
                  />
                </label>
                <label className="flex flex-col gap-1 text-xs font-semibold uppercase text-on-surface-muted">
                  Mulai Tanggal (Opsional)
                  <input
                    type="date"
                    value={form.starts_at}
                    onChange={(e) => setForm((prev) => ({ ...prev, starts_at: e.target.value }))}
                    className="rounded bg-surface-deep border border-outline text-sm text-on-surface px-3 py-2 focus:border-secondary focus:ring-0"
                  />
                </label>
                <label className="flex flex-col gap-1 text-xs font-semibold uppercase text-on-surface-muted">
                  Berakhir Tanggal (Opsional)
                  <input
                    type="date"
                    value={form.ends_at}
                    onChange={(e) => setForm((prev) => ({ ...prev, ends_at: e.target.value }))}
                    className="rounded bg-surface-deep border border-outline text-sm text-on-surface px-3 py-2 focus:border-secondary focus:ring-0"
                  />
                </label>
                <label className="flex flex-col gap-1 text-xs font-semibold uppercase text-on-surface-muted">
                  Urutan Tampil
                  <input
                    type="number"
                    value={form.sort_order}
                    onChange={(e) => setForm((prev) => ({ ...prev, sort_order: Number(e.target.value) }))}
                    className="rounded bg-surface-deep border border-outline text-sm text-on-surface px-3 py-2 tabular-nums focus:border-secondary focus:ring-0"
                  />
                </label>

                <div className="sm:col-span-2 flex flex-wrap gap-4 pt-1 text-xs text-on-surface">
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form.is_active}
                      onChange={(e) => setForm((prev) => ({ ...prev, is_active: e.target.checked }))}
                      className="rounded bg-surface-deep border-outline text-primary focus:ring-0"
                    />
                    Aktif
                  </label>
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form.show_as_highlight}
                      onChange={(e) => setForm((prev) => ({ ...prev, show_as_highlight: e.target.checked }))}
                      className="rounded bg-surface-deep border-outline text-primary focus:ring-0"
                    />
                    Tampilkan sebagai Highlight Homepage
                  </label>
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form.show_as_popup}
                      onChange={(e) => setForm((prev) => ({ ...prev, show_as_popup: e.target.checked }))}
                      className="rounded bg-surface-deep border-outline text-primary focus:ring-0"
                    />
                    Tampilkan sebagai Popup Modal
                  </label>
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 border-t border-outline pt-4">
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="px-4 py-2 rounded border border-outline-strong text-xs font-semibold uppercase text-on-surface cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={saving || uploading}
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded bg-primary hover:bg-primary-hover text-on-primary text-xs font-semibold uppercase tracking-wider cursor-pointer disabled:opacity-60"
              >
                {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                {editingId ? "Simpan Perubahan" : "Simpan Promo"}
              </button>
            </div>
          </form>
        )}

        {/* List */}
        {loading && items.length === 0 ? (
          <div className="py-12 flex items-center justify-center gap-2 text-sm text-on-surface-muted">
            <Loader2 className="w-4 h-4 animate-spin text-primary" />
            Memuat promo...
          </div>
        ) : items.length === 0 ? (
          <div className="rounded-md bg-surface-container border border-dashed border-outline p-10 text-center text-sm text-on-surface-muted">
            Belum ada promo. Klik <strong>Tambah Promo</strong> untuk membuat Highlight atau Popup di homepage.
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {items.map((promo) => (
              <div
                key={promo.id}
                className="rounded-lg bg-surface-container border border-outline p-4 flex flex-col sm:flex-row gap-4 items-start"
              >
                <div className="relative w-full sm:w-36 aspect-[16/10] rounded bg-surface-deep border border-outline overflow-hidden shrink-0 flex items-center justify-center">
                  {promo.image_url ? (
                    <Image
                      src={promo.image_url}
                      alt={promo.title}
                      fill
                      sizes="144px"
                      unoptimized
                      className="object-cover"
                    />
                  ) : (
                    <Megaphone className="w-7 h-7 text-on-surface-muted/40" />
                  )}
                </div>

                <div className="flex-1 min-w-0 flex flex-col gap-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-2 py-0.5 rounded-sm bg-primary/15 border border-primary/40 text-primary text-[10px] font-bold uppercase">
                      {promo.badge_text}
                    </span>
                    {promo.promo_code && (
                      <span className="px-2 py-0.5 rounded-sm bg-surface-deep border border-dashed border-outline-strong font-mono text-[10px] font-bold text-on-surface">
                        {promo.promo_code}
                      </span>
                    )}
                    <span className="text-[11px] text-on-surface-muted tabular-nums">
                      Urutan #{promo.sort_order}
                    </span>
                  </div>
                  <h3 className="text-base font-semibold text-on-surface">
                    {promo.title}
                  </h3>
                  {promo.subtitle && (
                    <p className="text-xs text-on-surface-muted line-clamp-2">
                      {promo.subtitle}
                    </p>
                  )}

                  <div className="flex flex-wrap items-center gap-2 pt-1.5">
                    <button
                      type="button"
                      onClick={() => handleToggleField(promo, "is_active")}
                      className={cn(
                        "px-2.5 py-1 rounded border text-[10px] font-bold uppercase cursor-pointer",
                        promo.is_active
                          ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-400"
                          : "bg-surface-deep border-outline text-on-surface-muted"
                      )}
                    >
                      {promo.is_active ? "Aktif" : "Nonaktif"}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleToggleField(promo, "show_as_highlight")}
                      className={cn(
                        "px-2.5 py-1 rounded border text-[10px] font-bold uppercase cursor-pointer",
                        promo.show_as_highlight
                          ? "bg-secondary/20 border-secondary/50 text-on-surface"
                          : "bg-surface-deep border-outline text-on-surface-muted"
                      )}
                    >
                      Highlight {promo.show_as_highlight ? "ON" : "OFF"}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleToggleField(promo, "show_as_popup")}
                      className={cn(
                        "px-2.5 py-1 rounded border text-[10px] font-bold uppercase cursor-pointer",
                        promo.show_as_popup
                          ? "bg-primary/20 border-primary/50 text-primary"
                          : "bg-surface-deep border-outline text-on-surface-muted"
                      )}
                    >
                      Popup {promo.show_as_popup ? "ON" : "OFF"}
                    </button>
                  </div>
                </div>

                <div className="flex sm:flex-col gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setPreviewPromo(promo)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-outline bg-surface-deep hover:border-secondary text-[10px] font-semibold uppercase text-on-surface cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    Preview
                  </button>
                  <button
                    type="button"
                    onClick={() => openEdit(promo)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-outline bg-surface-deep hover:border-secondary text-[10px] font-semibold uppercase text-on-surface cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(promo)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-outline hover:border-primary text-[10px] font-semibold uppercase text-on-surface-muted hover:text-primary cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Hapus
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </AdminShell>

      {/* Preview Popup Modal */}
      {previewPromo && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs"
          onClick={(e) => {
            if (e.target === e.currentTarget) setPreviewPromo(null);
          }}
        >
          <div className="relative w-full max-w-md rounded-xl bg-surface-container border border-primary/60 shadow-2xl overflow-hidden flex flex-col">
            <button
              type="button"
              onClick={() => setPreviewPromo(null)}
              className="absolute top-3 right-3 z-10 w-8 h-8 rounded-full bg-black/75 text-white flex items-center justify-center hover:bg-primary cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
            {previewPromo.image_url && (
              <div className="relative aspect-[16/10] w-full bg-surface-deep border-b border-outline">
                <Image
                  src={previewPromo.image_url}
                  alt={previewPromo.title}
                  fill
                  sizes="448px"
                  unoptimized
                  className="object-cover"
                />
              </div>
            )}
            <div className="p-6 flex flex-col gap-3">
              <span className="px-2.5 py-0.5 rounded-sm bg-primary/15 border border-primary/40 text-primary text-[11px] font-bold uppercase w-fit">
                {previewPromo.badge_text}
              </span>
              <h3 className="font-headline text-xl uppercase text-on-surface">
                {previewPromo.title}
              </h3>
              {previewPromo.subtitle && (
                <p className="text-sm text-on-surface-muted leading-6">
                  {previewPromo.subtitle}
                </p>
              )}
              {previewPromo.promo_code && (
                <div className="px-4 py-2 rounded border border-dashed border-primary/60 bg-surface-deep flex justify-between text-xs">
                  <span className="text-on-surface-muted uppercase font-semibold">Kode Promo</span>
                  <span className="font-mono font-bold text-on-surface">{previewPromo.promo_code}</span>
                </div>
              )}
              <button
                type="button"
                onClick={() => setPreviewPromo(null)}
                className="w-full py-2.5 rounded bg-primary text-on-primary text-xs font-semibold uppercase tracking-wider cursor-pointer"
              >
                {previewPromo.cta_label}
              </button>
            </div>
          </div>
        </div>
      )}

      <Footer />
    </div>
  );
}

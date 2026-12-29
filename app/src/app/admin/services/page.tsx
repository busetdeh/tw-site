"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  GraduationCap,
  Loader2,
  Pencil,
  Plus,
  Trash2,
  Upload,
  Wrench,
} from "lucide-react";
import { useAuth } from "@/components/auth/auth-context";
import { AdminShell } from "@/components/admin/admin-sub-nav";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { Pagination } from "@/components/ui/pagination";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { uploadUserImage } from "@/lib/supabase/storage";
import { cn, formatRupiah } from "@/lib/utils";
import type { ServiceCategory, ServiceProgram } from "@/types/database";

const DEFAULT_IMG: Record<ServiceCategory, string> = {
  training: "/images/image_1.png",
  repair: "/images/repair/image_1.png",
};

function makeSlug(title: string): string {
  const base = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 48);
  return `${base || "service"}-${Math.random().toString(36).slice(2, 6)}`;
}

const INPUT_CLASS =
  "w-full rounded bg-surface-deep border border-outline focus:border-secondary focus:ring-0 text-on-surface text-sm px-3 py-2";
const LABEL_CLASS = "font-label text-label-sm uppercase text-on-surface-muted";

export default function AdminServicesPage() {
  const { user, profile, loading: authLoading } = useAuth();
  const isAdmin = profile?.role === "admin";

  const [items, setItems] = useState<ServiceProgram[]>([]);
  const [loading, setLoading] = useState(false);
  const [usingLiveData, setUsingLiveData] = useState(false);
  const [filter, setFilter] = useState<"all" | ServiceCategory>("all");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  // Form state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [category, setCategory] = useState<ServiceCategory>("training");
  const [title, setTitle] = useState("");
  const [subtitle, setSubtitle] = useState("");
  const [description, setDescription] = useState("");
  const [price, setPrice] = useState("250000");
  const [durationLabel, setDurationLabel] = useState("2 Jam");
  const [location, setLocation] = useState("TW Basecamp Jakarta Selatan");
  const [sortOrder, setSortOrder] = useState(0);
  const [isPublished, setIsPublished] = useState(true);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreviewUrl, setImagePreviewUrl] = useState<string | null>(null);
  const [existingImageUrl, setExistingImageUrl] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const titleRef = useRef<HTMLInputElement>(null);

  const showToast = (msg: string) => {
    setErrorMsg(null);
    setToast(msg);
    setTimeout(() => setToast((prev) => (prev === msg ? null : prev)), 2500);
  };

  useEffect(() => {
    if (!imageFile) {
      setImagePreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(imageFile);
    setImagePreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [imageFile]);

  const fetchServices = useCallback(async () => {
    if (!isSupabaseConfigured() || !isAdmin) return;
    setLoading(true);
    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("service_programs")
        .select("*")
        .order("sort_order", { ascending: true })
        .order("created_at", { ascending: false });

      if (error) {
        setUsingLiveData(false);
        setErrorMsg(
          `Tabel service_programs belum tersedia (${error.message}). Jalankan migration 20261229_training_and_repair_services.sql di Supabase SQL Editor.`
        );
        return;
      }

      setItems((data ?? []) as ServiceProgram[]);
      setUsingLiveData(true);
      setErrorMsg(null);
    } finally {
      setLoading(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    if (isAdmin) {
      fetchServices();
    }
  }, [isAdmin, fetchServices]);

  const resetForm = () => {
    setEditingId(null);
    setCategory("training");
    setTitle("");
    setSubtitle("");
    setDescription("");
    setPrice("250000");
    setDurationLabel("2 Jam");
    setLocation("TW Basecamp Jakarta Selatan");
    setSortOrder(items.length + 1);
    setIsPublished(true);
    setImageFile(null);
    setExistingImageUrl(null);
  };

  const handleEdit = (row: ServiceProgram) => {
    setEditingId(row.id);
    setCategory(row.category);
    setTitle(row.title);
    setSubtitle(row.subtitle || "");
    setDescription(row.description || "");
    setPrice(String(row.price ?? 0));
    setDurationLabel(row.duration_label || "");
    setLocation(row.location || "");
    setSortOrder(Number(row.sort_order ?? 0));
    setIsPublished(Boolean(row.is_published));
    setImageFile(null);
    setExistingImageUrl(row.image_url || null);
    titleRef.current?.focus();
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setErrorMsg("Judul program wajib diisi.");
      return;
    }
    if (!user || !isAdmin || !isSupabaseConfigured()) {
      setErrorMsg("Login sebagai admin dengan Supabase aktif untuk menyimpan.");
      return;
    }

    setSaving(true);
    setErrorMsg(null);
    try {
      const supabase = createClient();
      let finalImageUrl = existingImageUrl || DEFAULT_IMG[category];
      if (imageFile) {
        const uploaded = await uploadUserImage("gallery", user.id, imageFile, {
          maxWidth: 1280,
          quality: 0.82,
        });
        finalImageUrl = uploaded.publicUrl;
      }

      const payload = {
        category,
        title: cleanTitle,
        subtitle: subtitle.trim() || null,
        description: description.trim() || null,
        price: Math.max(0, Number(price.replace(/[^0-9]/g, "")) || 0),
        duration_label: durationLabel.trim() || null,
        location: location.trim() || null,
        image_url: finalImageUrl,
        is_published: isPublished,
        sort_order: Number(sortOrder) || 0,
        updated_at: new Date().toISOString(),
      };

      if (editingId) {
        const { error } = await supabase
          .from("service_programs")
          .update(payload)
          .eq("id", editingId);
        if (error) throw error;
        showToast("Program diperbarui");
      } else {
        const { error } = await supabase.from("service_programs").insert({
          ...payload,
          slug: makeSlug(cleanTitle),
        });
        if (error) throw error;
        showToast("Program baru ditambahkan");
      }

      resetForm();
      await fetchServices();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Gagal menyimpan program.");
    } finally {
      setSaving(false);
    }
  };

  const handleTogglePublish = async (row: ServiceProgram) => {
    if (!isAdmin || !isSupabaseConfigured()) return;
    const supabase = createClient();
    const { error } = await supabase
      .from("service_programs")
      .update({ is_published: !row.is_published, updated_at: new Date().toISOString() })
      .eq("id", row.id);
    if (error) {
      setErrorMsg(error.message);
      return;
    }
    setItems((prev) =>
      prev.map((i) => (i.id === row.id ? { ...i, is_published: !row.is_published } : i))
    );
    showToast(!row.is_published ? "Program dipublikasikan" : "Disimpan ke Draft");
  };

  const handleDelete = async (row: ServiceProgram) => {
    if (!isAdmin || !isSupabaseConfigured()) return;
    if (!window.confirm(`Hapus program "${row.title}"?`)) return;
    const supabase = createClient();
    const { error } = await supabase.from("service_programs").delete().eq("id", row.id);
    if (error) {
      setErrorMsg(error.message);
      return;
    }
    setItems((prev) => prev.filter((i) => i.id !== row.id));
    if (editingId === row.id) resetForm();
    showToast("Program dihapus");
  };

  const filtered = useMemo(
    () => items.filter((i) => filter === "all" || i.category === filter),
    [items, filter]
  );

  const safePage = Math.min(
    currentPage,
    Math.max(1, Math.ceil(filtered.length / pageSize))
  );
  const paginated = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  return (
    <div className="min-h-screen flex flex-col bg-surface">
      <Navbar />
      <AdminShell>
        {!authLoading && !isAdmin && isSupabaseConfigured() && (
          <div className="rounded-md bg-surface-container border border-primary/60 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-sm text-on-surface">
              Login sebagai <strong>admin</strong> untuk mengelola program Training/Lesson &amp; Repair.
            </p>
            <Link
              href="/login?next=/admin/services"
              className="px-4 py-2 rounded bg-primary text-on-primary text-xs font-semibold uppercase tracking-wider shrink-0 w-fit"
            >
              Login Admin
            </Link>
          </div>
        )}

        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-outline pb-6">
          <div className="flex flex-col gap-1">
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded-sm bg-surface-container border border-outline text-[11px] font-semibold uppercase tracking-wider text-on-surface-muted w-fit">
                {usingLiveData ? "Supabase Live" : "Menunggu Migration"}
              </span>
              <Link
                href="/repair-booking"
                target="_blank"
                className="text-xs font-semibold uppercase tracking-wider text-primary hover:underline"
              >
                Lihat Halaman Registrasi →
              </Link>
            </div>
            <h1 className="font-headline text-headline-lg-mobile lg:text-headline-lg uppercase text-on-surface mt-1">
              TRAINING, LESSON &amp; REPAIR
            </h1>
            <p className="text-sm text-on-surface-muted">
              Kelola paket kelas/coaching FPV dan layanan bengkel repair yang tampil di homepage &amp; form booking.
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              resetForm();
              titleRef.current?.focus();
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded bg-primary hover:bg-primary-hover text-on-primary text-xs font-semibold uppercase tracking-wider cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Tambah Program
          </button>
        </div>

        {toast && (
          <div className="px-4 py-2 rounded bg-secondary text-on-secondary text-xs font-semibold uppercase tracking-wider w-fit">
            {toast}
          </div>
        )}

        {errorMsg && (
          <div role="alert" className="p-3 rounded bg-surface-container border border-primary/60 text-xs text-primary">
            {errorMsg}
          </div>
        )}

        {/* Form CRUD */}
        <section className="bg-surface-container border border-outline-strong rounded-lg p-5 sm:p-6 flex flex-col gap-4">
          <h2 className="font-headline text-headline-sm uppercase text-on-surface border-b border-outline pb-2">
            {editingId ? "EDIT PROGRAM" : "TAMBAH PROGRAM BARU"}
          </h2>

          <form onSubmit={handleSave} className="grid grid-cols-1 md:grid-cols-6 gap-4 items-end">
            <div className="md:col-span-2 flex flex-col gap-1">
              <label htmlFor="svc-title" className={LABEL_CLASS}>
                Judul Program
              </label>
              <input
                ref={titleRef}
                id="svc-title"
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="cth: 1-on-1 Acro Coaching"
                className={INPUT_CLASS}
              />
            </div>

            <div className="flex flex-col gap-1">
              <label htmlFor="svc-cat" className={LABEL_CLASS}>
                Kategori
              </label>
              <select
                id="svc-cat"
                value={category}
                onChange={(e) => setCategory(e.target.value as ServiceCategory)}
                className={INPUT_CLASS}
              >
                <option value="training">Training / Lesson</option>
                <option value="repair">Repair &amp; Tuning</option>
              </select>
            </div>

            <div className="flex flex-col gap-1">
              <label htmlFor="svc-price" className={LABEL_CLASS}>
                Biaya / Estimasi (Rp)
              </label>
              <input
                id="svc-price"
                type="text"
                value={price}
                onChange={(e) => setPrice(e.target.value.replace(/[^0-9]/g, ""))}
                placeholder="250000"
                className={cn(INPUT_CLASS, "tabular-nums")}
              />
            </div>

            <div className="flex flex-col gap-1">
              <label htmlFor="svc-dur" className={LABEL_CLASS}>
                Durasi
              </label>
              <input
                id="svc-dur"
                type="text"
                value={durationLabel}
                onChange={(e) => setDurationLabel(e.target.value)}
                placeholder="2 Jam / 1–2 Hari"
                className={INPUT_CLASS}
              />
            </div>

            <div className="flex flex-col gap-1">
              <label htmlFor="svc-order" className={LABEL_CLASS}>
                Urutan
              </label>
              <input
                id="svc-order"
                type="number"
                value={sortOrder}
                onChange={(e) => setSortOrder(Number(e.target.value) || 0)}
                className={cn(INPUT_CLASS, "tabular-nums")}
              />
            </div>

            <div className="md:col-span-3 flex flex-col gap-1">
              <label htmlFor="svc-sub" className={LABEL_CLASS}>
                Subjudul Singkat
              </label>
              <input
                id="svc-sub"
                type="text"
                value={subtitle}
                onChange={(e) => setSubtitle(e.target.value)}
                placeholder="Ringkasan 1 baris untuk kartu homepage"
                className={INPUT_CLASS}
              />
            </div>

            <div className="md:col-span-3 flex flex-col gap-1">
              <label htmlFor="svc-loc" className={LABEL_CLASS}>
                Lokasi
              </label>
              <input
                id="svc-loc"
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="TW Basecamp Jakarta Selatan"
                className={INPUT_CLASS}
              />
            </div>

            <div className="md:col-span-6 flex flex-col gap-1">
              <label htmlFor="svc-desc" className={LABEL_CLASS}>
                Deskripsi Lengkap
              </label>
              <textarea
                id="svc-desc"
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Detail materi pelatihan atau cakupan layanan repair..."
                className={INPUT_CLASS}
              />
            </div>

            <div className="md:col-span-4 flex flex-wrap items-center gap-4">
              <div className="flex items-center gap-3">
                <div className="relative w-14 h-14 rounded overflow-hidden border border-outline bg-surface-deep shrink-0">
                  <Image
                    src={imagePreviewUrl || existingImageUrl || DEFAULT_IMG[category]}
                    alt={title || "Thumbnail program"}
                    fill
                    sizes="56px"
                    unoptimized={Boolean(
                      (imagePreviewUrl || existingImageUrl || "").startsWith("http") ||
                        (imagePreviewUrl || "").startsWith("blob:")
                    )}
                    className="object-cover"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-outline-strong bg-surface-deep hover:border-secondary text-xs text-on-surface cursor-pointer w-fit">
                    <Upload className="w-3.5 h-3.5" />
                    <span>{imageFile ? imageFile.name : "Upload Foto"}</span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={(e) => setImageFile(e.target.files?.[0] ?? null)}
                      className="sr-only"
                    />
                  </label>
                  <span className="text-[11px] text-on-surface-muted">
                    Rekomendasi: <strong className="text-on-surface">1200 × 900 px</strong> (rasio 4:3, aman di 16:9 &amp; 1:1)
                  </span>
                </div>
              </div>

              <label className="inline-flex items-center gap-2 text-xs text-on-surface cursor-pointer">
                <input
                  type="checkbox"
                  checked={isPublished}
                  onChange={(e) => setIsPublished(e.target.checked)}
                  className="rounded bg-surface-deep border-outline text-primary focus:ring-0"
                />
                <span>Published (Tampil di Frontend)</span>
              </label>
            </div>

            <div className="md:col-span-2 flex items-center gap-2">
              <button
                type="submit"
                disabled={saving}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2 min-h-[38px] rounded bg-primary hover:bg-primary-hover disabled:opacity-60 text-on-primary font-label text-label-md uppercase tracking-wider cursor-pointer"
              >
                {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                {editingId ? "Update" : "Simpan"}
              </button>
              <button
                type="button"
                onClick={resetForm}
                className="px-3 py-2 min-h-[38px] rounded border border-outline-strong hover:border-secondary text-on-surface-muted hover:text-on-surface font-label text-label-sm uppercase cursor-pointer"
              >
                Reset
              </button>
            </div>
          </form>
        </section>

        {/* Filter Tabs */}
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              ["all", "Semua"],
              ["training", "Training / Lesson"],
              ["repair", "Repair & Tuning"],
            ] as const
          ).map(([k, label]) => (
            <button
              key={k}
              type="button"
              onClick={() => {
                setFilter(k);
                setCurrentPage(1);
              }}
              className={cn(
                "px-3.5 py-1.5 rounded text-xs font-semibold uppercase tracking-wider cursor-pointer transition-colors",
                filter === k
                  ? "bg-primary text-on-primary"
                  : "bg-surface-container border border-outline text-on-surface-muted hover:text-on-surface"
              )}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Table */}
        <div className="bg-surface-container border border-outline rounded-lg overflow-x-auto">
          {loading ? (
            <div className="py-12 flex items-center justify-center gap-2 text-sm text-on-surface-muted">
              <Loader2 className="w-4 h-4 animate-spin text-primary" />
              Memuat daftar program...
            </div>
          ) : paginated.length === 0 ? (
            <p className="py-10 text-center text-sm text-on-surface-muted">
              Belum ada program training atau repair. Tambahkan program baru di atas.
            </p>
          ) : (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-outline bg-surface-container-high">
                  <th className="px-5 py-3.5 font-label text-label-sm uppercase text-on-surface-muted">
                    Program
                  </th>
                  <th className="px-4 py-3.5 font-label text-label-sm uppercase text-on-surface-muted">
                    Kategori
                  </th>
                  <th className="px-4 py-3.5 font-label text-label-sm uppercase text-on-surface-muted">
                    Biaya / Durasi
                  </th>
                  <th className="px-4 py-3.5 font-label text-label-sm uppercase text-on-surface-muted">
                    Status
                  </th>
                  <th className="px-5 py-3.5 font-label text-label-sm uppercase text-on-surface-muted text-right">
                    Aksi
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline">
                {paginated.map((row) => (
                  <tr key={row.id} className="hover:bg-surface-container-high/50">
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-3">
                        <div className="relative w-12 h-12 rounded overflow-hidden border border-outline bg-surface-deep shrink-0">
                          <Image
                            src={row.image_url || DEFAULT_IMG[row.category]}
                            alt={row.title}
                            fill
                            sizes="48px"
                            unoptimized={Boolean(row.image_url?.startsWith("http"))}
                            className="object-cover"
                          />
                        </div>
                        <div className="min-w-0">
                          <p className="font-title text-title-md text-on-surface">{row.title}</p>
                          <p className="text-xs text-on-surface-muted line-clamp-1">
                            {row.subtitle || row.location || "-"}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-4">
                      <span
                        className={cn(
                          "inline-flex items-center gap-1 px-2 py-0.5 rounded-sm text-[11px] font-semibold uppercase",
                          row.category === "training"
                            ? "bg-secondary text-on-secondary"
                            : "bg-tertiary border border-outline-strong text-on-surface"
                        )}
                      >
                        {row.category === "training" ? (
                          <GraduationCap className="w-3 h-3" />
                        ) : (
                          <Wrench className="w-3 h-3" />
                        )}
                        {row.category === "training" ? "Training" : "Repair"}
                      </span>
                    </td>
                    <td className="px-4 py-4 text-sm tabular-nums">
                      <p className="text-on-surface font-medium">
                        {row.price > 0 ? formatRupiah(row.price) : "Gratis"}
                      </p>
                      <p className="text-xs text-on-surface-muted">{row.duration_label || "-"}</p>
                    </td>
                    <td className="px-4 py-4">
                      <button
                        type="button"
                        onClick={() => handleTogglePublish(row)}
                        className={cn(
                          "px-2.5 py-1 rounded-sm text-xs font-semibold uppercase cursor-pointer",
                          row.is_published
                            ? "bg-secondary text-on-secondary"
                            : "bg-tertiary text-on-surface-muted border border-outline-strong"
                        )}
                      >
                        {row.is_published ? "Published" : "Draft"}
                      </button>
                    </td>
                    <td className="px-5 py-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleEdit(row)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-outline-strong hover:border-secondary text-on-surface font-label text-label-sm uppercase cursor-pointer"
                        >
                          <Pencil className="w-3 h-3" />
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(row)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-outline-strong hover:border-primary text-on-surface-muted hover:text-primary font-label text-label-sm uppercase cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                          Hapus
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
          currentPage={safePage}
          totalItems={filtered.length}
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

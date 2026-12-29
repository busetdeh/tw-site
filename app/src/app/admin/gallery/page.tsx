"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { Images, Loader2, Pencil, Plus, RefreshCw, Trash2, Upload } from "lucide-react";
import { useAuth } from "@/components/auth/auth-context";
import { AdminShell } from "@/components/admin/admin-sub-nav";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { Pagination } from "@/components/ui/pagination";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { deleteStorageRecord, uploadUserImage } from "@/lib/supabase/storage";
import { cn } from "@/lib/utils";
import type { GalleryItem } from "@/types/database";

interface GalleryRow {
  id: string;
  title: string;
  albumName: string;
  category: string;
  mediaType: "photo" | "video";
  mediaUrl: string;
  mediaUrls: string[];
  isFeatured: boolean;
  isLive?: boolean;
}

const DEMO_GALLERY: GalleryRow[] = [
  {
    id: "gal-demo-1",
    title: "PIK 2 Night Race Album",
    albumName: "PIK 2 Night Race Round 1",
    category: "Racing",
    mediaType: "photo",
    mediaUrl: "/images/gallery/image_1.png",
    mediaUrls: ["/images/gallery/image_1.png", "/images/gallery/image_2.png"],
    isFeatured: true,
  },
];

const CATEGORIES = ["Freestyle", "Racing", "Cinelifter", "Events"];

const GALLERY_PER_PAGE = 10;

export default function AdminGalleryPage() {
  const { user, profile, loading: authLoading } = useAuth();
  const isAdmin = profile?.role === "admin";

  const [items, setItems] = useState<GalleryRow[]>(DEMO_GALLERY);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(GALLERY_PER_PAGE);
  const [usingLiveData, setUsingLiveData] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Form state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [albumName, setAlbumName] = useState("");
  const [category, setCategory] = useState("Freestyle");
  const [mediaType, setMediaType] = useState<"photo" | "video">("photo");
  const [coverUrl, setCoverUrl] = useState("");
  const [extraUrlsText, setExtraUrlsText] = useState("");
  const [uploadFiles, setUploadFiles] = useState<File[]>([]);
  const [isFeatured, setIsFeatured] = useState(false);

  const showToast = (msg: string) => {
    setErrorMsg(null);
    setToast(msg);
    setTimeout(() => setToast((prev) => (prev === msg ? null : prev)), 2500);
  };

  const resetForm = () => {
    setEditingId(null);
    setTitle("");
    setAlbumName("");
    setCategory("Freestyle");
    setMediaType("photo");
    setCoverUrl("");
    setExtraUrlsText("");
    setUploadFiles([]);
    setIsFeatured(false);
  };

  const fetchGallery = useCallback(async () => {
    if (!isSupabaseConfigured()) return;
    setRefreshing(true);
    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("gallery_items")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) {
        setUsingLiveData(false);
        return;
      }
      setItems(
        ((data ?? []) as GalleryItem[]).map((g) => ({
          id: g.id,
          title: g.title,
          albumName: g.album_name || g.title,
          category: g.category,
          mediaType: g.media_type,
          mediaUrl: g.thumbnail_url || g.media_url,
          mediaUrls: Array.isArray(g.media_urls) ? g.media_urls : [g.media_url],
          isFeatured: g.is_featured,
          isLive: true,
        }))
      );
      setUsingLiveData(true);
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchGallery();
  }, [fetchGallery]);

  const handleEdit = (row: GalleryRow) => {
    setEditingId(row.id);
    setTitle(row.title);
    setAlbumName(row.albumName);
    setCategory(row.category);
    setMediaType(row.mediaType);
    setCoverUrl(row.mediaUrl);
    setExtraUrlsText(row.mediaUrls.filter((u) => u !== row.mediaUrl).join("\n"));
    setUploadFiles([]);
    setIsFeatured(row.isFeatured);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setErrorMsg("Judul album / foto wajib diisi.");
      return;
    }

    const extraList = extraUrlsText
      .split("\n")
      .map((u) => u.trim())
      .filter(Boolean);

    if (!isAdmin || !user || !isSupabaseConfigured() || !usingLiveData) {
      showToast("Perubahan album disimpan (Demo — login sebagai admin)");
      resetForm();
      return;
    }

    setSaving(true);
    setErrorMsg(null);
    try {
      const uploadedUrls: string[] = [];
      for (const file of uploadFiles) {
        const up = await uploadUserImage("gallery", user.id, file, {
          maxWidth: 1600,
          maxHeight: 1200,
          maxSizeKB: 380,
        });
        uploadedUrls.push(up.publicUrl);
      }

      const primaryUrl =
        coverUrl.trim() || uploadedUrls[0] || "/images/gallery/image_1.png";
      const allUrls = Array.from(
        new Set([primaryUrl, ...uploadedUrls, ...extraList])
      );

      const payload = {
        title: title.trim(),
        album_name: albumName.trim() || title.trim(),
        category,
        media_type: mediaType,
        media_url: primaryUrl,
        thumbnail_url: primaryUrl,
        media_urls: allUrls,
        pilot_id: user.id,
        is_featured: isFeatured,
      };

      const supabase = createClient();
      if (editingId) {
        const { error } = await supabase
          .from("gallery_items")
          .update(payload)
          .eq("id", editingId);
        if (error) throw error;
        showToast("Album galeri berhasil diperbarui");
      } else {
        const { error } = await supabase.from("gallery_items").insert(payload);
        if (error) throw error;
        showToast("Album galeri baru berhasil ditambahkan");
      }

      await fetchGallery();
      resetForm();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Gagal menyimpan galeri.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (row: GalleryRow) => {
    if (!row.isLive || !isAdmin || !isSupabaseConfigured()) {
      setItems((prev) => prev.filter((item) => item.id !== row.id));
      showToast("Album dihapus (Demo)");
      return;
    }
    try {
      const result = await deleteStorageRecord("gallery_items", row.id);
      setItems((prev) => prev.filter((item) => item.id !== row.id));
      showToast(result.warning || "Album dihapus");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Gagal menghapus album.");
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-surface">
      <Navbar />
      <AdminShell>
        {!authLoading && !isAdmin && isSupabaseConfigured() && (
          <div className="rounded-md bg-surface-container border border-primary/60 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-sm text-on-surface">
              Mode preview aktif. Login sebagai <strong>admin</strong> untuk mengelola album galeri di Supabase.
            </p>
            <Link
              href="/login?next=/admin/gallery"
              className="px-4 py-2 rounded bg-primary text-on-primary text-xs font-semibold uppercase tracking-wider shrink-0 w-fit"
            >
              Login Admin
            </Link>
          </div>
        )}

        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-outline pb-6">
          <div className="flex flex-col gap-1">
            <div className="flex items-center gap-2 mb-1">
              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-sm bg-surface-container border border-outline text-[11px] font-semibold uppercase tracking-wider text-on-surface-muted">
                <span
                  className={cn(
                    "w-1.5 h-1.5 rounded-full",
                    usingLiveData ? "bg-green-500 animate-pulse" : "bg-primary"
                  )}
                />
                {usingLiveData ? "Supabase Live" : "Demo Data"}
              </span>
              {isSupabaseConfigured() && (
                <button
                  type="button"
                  onClick={fetchGallery}
                  disabled={refreshing}
                  className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-sm bg-surface-container border border-outline text-[11px] font-semibold uppercase text-on-surface-muted hover:text-on-surface cursor-pointer"
                >
                  <RefreshCw className={cn("w-3 h-3", refreshing && "animate-spin")} />
                  Refresh
                </button>
              )}
            </div>
            <h1 className="font-headline text-headline-lg-mobile lg:text-headline-lg uppercase text-on-surface">
              GALLERY ALBUM MANAGEMENT
            </h1>
            <p className="text-sm text-on-surface-muted">
              Kelola album foto &amp; reel komunitas (semua foto yang diupload otomatis dikompres ke WebP).
            </p>
          </div>
        </div>

        {toast && (
          <div className="rounded bg-success/15 border border-success/40 px-4 py-2.5 text-sm text-green-400">
            {toast}
          </div>
        )}
        {errorMsg && (
          <div className="rounded bg-primary/15 border border-primary/40 px-4 py-2.5 text-sm text-primary">
            {errorMsg}
          </div>
        )}

        {/* Form */}
        <section className="bg-surface-container border border-outline-strong rounded-lg p-5 sm:p-6 flex flex-col gap-4">
          <div className="flex items-center justify-between border-b border-outline pb-3">
            <h2 className="font-headline text-headline-md uppercase text-on-surface">
              {editingId ? "Edit Album" : "Tambah Album Baru"}
            </h2>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="text-xs font-semibold uppercase text-on-surface-muted hover:text-on-surface cursor-pointer"
              >
                Batal Edit
              </button>
            )}
          </div>

          <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Judul Item / Album"
              className="rounded bg-surface-deep border border-outline focus:border-secondary focus:ring-0 text-sm text-on-surface px-3 py-2"
            />
            <input
              type="text"
              value={albumName}
              onChange={(e) => setAlbumName(e.target.value)}
              placeholder="Nama Album (opsional, untuk grup foto)"
              className="rounded bg-surface-deep border border-outline focus:border-secondary focus:ring-0 text-sm text-on-surface px-3 py-2"
            />
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="rounded bg-surface-deep border border-outline focus:border-secondary focus:ring-0 text-sm text-on-surface px-3 py-2"
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <select
              value={mediaType}
              onChange={(e) => setMediaType(e.target.value as "photo" | "video")}
              className="rounded bg-surface-deep border border-outline focus:border-secondary focus:ring-0 text-sm text-on-surface px-3 py-2"
            >
              <option value="photo">Photo Album</option>
              <option value="video">Video Reel</option>
            </select>
            <input
              type="text"
              value={coverUrl}
              onChange={(e) => setCoverUrl(e.target.value)}
              placeholder="URL Cover (opsional jika upload file)"
              className="rounded bg-surface-deep border border-outline focus:border-secondary focus:ring-0 text-sm text-on-surface px-3 py-2 md:col-span-2"
            />
            <label className="md:col-span-2 inline-flex items-center justify-center gap-2 rounded bg-surface-deep border border-dashed border-outline-strong hover:border-secondary px-4 py-3 text-xs font-semibold uppercase text-on-surface cursor-pointer">
              <Upload className="w-4 h-4 text-primary" />
              <span>
                {uploadFiles.length > 0
                  ? `${uploadFiles.length} foto dipilih (Auto WebP)`
                  : "Upload Foto Album (Bisa pilih banyak file sekaligus — Auto WebP)"}
              </span>
              <input
                type="file"
                accept="image/*"
                multiple
                className="sr-only"
                onChange={(e) => setUploadFiles(Array.from(e.target.files ?? []))}
              />
            </label>
            <p className="text-[11px] text-on-surface-muted -mt-1">
              Rekomendasi: <strong className="text-on-surface">1280 × 960 px</strong> (4:3) atau <strong className="text-on-surface">1280 × 720 px</strong> (16:9) • JPG/PNG/WebP.
            </p>
            <textarea
              rows={2}
              value={extraUrlsText}
              onChange={(e) => setExtraUrlsText(e.target.value)}
              placeholder="URL foto tambahan (1 baris = 1 URL, opsional)"
              className="rounded bg-surface-deep border border-outline focus:border-secondary focus:ring-0 text-xs text-on-surface px-3 py-2 md:col-span-2"
            />
            <label className="inline-flex items-center gap-2 text-sm text-on-surface cursor-pointer">
              <input
                type="checkbox"
                checked={isFeatured}
                onChange={(e) => setIsFeatured(e.target.checked)}
                className="rounded bg-surface-deep border-outline-strong text-primary"
              />
              Featured di Homepage
            </label>
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded bg-primary hover:bg-primary-hover text-on-primary text-xs font-semibold uppercase tracking-wider cursor-pointer disabled:opacity-60"
              >
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
                {editingId ? "Simpan Perubahan" : "Simpan Album"}
              </button>
            </div>
          </form>
        </section>

        {/* List */}
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {items
            .slice(
              (Math.min(currentPage, Math.max(1, Math.ceil(items.length / pageSize))) - 1) *
                pageSize,
              Math.min(currentPage, Math.max(1, Math.ceil(items.length / pageSize))) *
                pageSize
            )
            .map((row) => (
            <div
              key={row.id}
              className="rounded-lg bg-surface-container border border-outline overflow-hidden flex flex-col"
            >
              <div className="relative aspect-video bg-surface-deep border-b border-outline">
                {row.mediaUrl && (
                  <Image
                    src={row.mediaUrl}
                    alt={row.title}
                    fill
                    sizes="320px"
                    unoptimized={row.mediaUrl.startsWith("http")}
                    className="object-cover"
                  />
                )}
                <span className="absolute top-2 left-2 px-2 py-0.5 rounded-sm bg-primary text-on-primary text-[10px] font-bold uppercase">
                  {row.category}
                </span>
                <span className="absolute bottom-2 right-2 inline-flex items-center gap-1 px-2 py-0.5 rounded-sm bg-surface-deep/90 border border-outline text-[10px] font-semibold text-on-surface">
                  <Images className="w-3 h-3" />
                  {row.mediaUrls.length}
                </span>
              </div>
              <div className="p-4 flex flex-col gap-2 flex-1">
                <h3 className="font-headline text-headline-sm uppercase text-on-surface truncate">
                  {row.albumName}
                </h3>
                <p className="text-xs text-on-surface-muted truncate">{row.title}</p>
                <div className="mt-auto pt-3 border-t border-outline flex items-center justify-end gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleEdit(row)}
                    className="p-2 rounded bg-surface-deep border border-outline hover:border-secondary cursor-pointer"
                    aria-label="Edit album"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(row)}
                    className="p-2 rounded bg-surface-deep border border-outline hover:border-primary hover:text-primary cursor-pointer"
                    aria-label="Hapus album"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </section>
        <Pagination
          currentPage={Math.min(
            currentPage,
            Math.max(1, Math.ceil(items.length / pageSize))
          )}
          totalItems={items.length}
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

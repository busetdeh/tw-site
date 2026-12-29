"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  ArrowDown,
  ArrowUp,
  Eye,
  EyeOff,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
  Upload,
} from "lucide-react";
import { useAuth } from "@/components/auth/auth-context";
import { AdminShell } from "@/components/admin/admin-sub-nav";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { HERO_SLIDES } from "@/data/homepage";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { deleteStorageRecord, uploadUserImage } from "@/lib/supabase/storage";
import { cn } from "@/lib/utils";
import type { HeroBanner } from "@/types/database";

interface BannerRow {
  id: string;
  headline: string;
  description: string;
  imageUrl: string;
  imageAlt: string;
  primaryCtaLabel: string;
  primaryCtaHref: string;
  secondaryCtaLabel: string;
  secondaryCtaHref: string;
  sortOrder: number;
  isActive: boolean;
  isLive?: boolean;
}

const DEMO_BANNERS: BannerRow[] = HERO_SLIDES.map((s, idx) => ({
  id: s.id,
  headline: s.headline,
  description: s.description,
  imageUrl: s.image,
  imageAlt: s.imageAlt,
  primaryCtaLabel: s.primaryCta.label,
  primaryCtaHref: s.primaryCta.href,
  secondaryCtaLabel: s.secondaryCta.label,
  secondaryCtaHref: s.secondaryCta.href,
  sortOrder: idx + 1,
  isActive: true,
}));

export default function AdminBannersPage() {
  const { user, profile, loading: authLoading } = useAuth();
  const isAdmin = profile?.role === "admin";

  const [banners, setBanners] = useState<BannerRow[]>(DEMO_BANNERS);
  const [usingLiveData, setUsingLiveData] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Form state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [headline, setHeadline] = useState("");
  const [description, setDescription] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [imageAlt, setImageAlt] = useState("");
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [primaryCtaLabel, setPrimaryCtaLabel] = useState("Explore Marketplace");
  const [primaryCtaHref, setPrimaryCtaHref] = useState("/shop");
  const [secondaryCtaLabel, setSecondaryCtaLabel] = useState("Join Free");
  const [secondaryCtaHref, setSecondaryCtaHref] = useState("/register");
  const [sortOrder, setSortOrder] = useState(1);
  const [isActive, setIsActive] = useState(true);

  const headlineInputRef = useRef<HTMLInputElement>(null);

  const showToast = (msg: string) => {
    setErrorMsg(null);
    setToast(msg);
    setTimeout(() => setToast((prev) => (prev === msg ? null : prev)), 2500);
  };

  const resetForm = useCallback(() => {
    setEditingId(null);
    setHeadline("");
    setDescription("");
    setImageUrl("");
    setImageAlt("");
    setImageFile(null);
    setPreviewUrl(null);
    setPrimaryCtaLabel("Explore Marketplace");
    setPrimaryCtaHref("/shop");
    setSecondaryCtaLabel("Join Free");
    setSecondaryCtaHref("/register");
    setSortOrder(banners.length + 1);
    setIsActive(true);
  }, [banners.length]);

  const fetchBanners = useCallback(async () => {
    if (!isSupabaseConfigured()) return;
    setRefreshing(true);
    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("hero_banners")
        .select("*")
        .order("sort_order", { ascending: true })
        .order("created_at", { ascending: true });

      if (error) {
        setUsingLiveData(false);
        return;
      }

      if (data && data.length > 0) {
        setBanners(
          (data as HeroBanner[]).map((b) => ({
            id: b.id,
            headline: b.headline,
            description: b.description,
            imageUrl: b.image_url,
            imageAlt: b.image_alt,
            primaryCtaLabel: b.primary_cta_label,
            primaryCtaHref: b.primary_cta_href,
            secondaryCtaLabel: b.secondary_cta_label,
            secondaryCtaHref: b.secondary_cta_href,
            sortOrder: b.sort_order,
            isActive: b.is_active,
            isLive: true,
          }))
        );
      } else {
        setBanners([]);
      }
      setUsingLiveData(true);
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchBanners();
  }, [fetchBanners]);

  useEffect(() => {
    if (!imageFile) return;
    const objectUrl = URL.createObjectURL(imageFile);
    setPreviewUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [imageFile]);

  const handleEdit = (b: BannerRow) => {
    setEditingId(b.id);
    setHeadline(b.headline);
    setDescription(b.description);
    setImageUrl(b.imageUrl);
    setImageAlt(b.imageAlt);
    setImageFile(null);
    setPreviewUrl(b.imageUrl);
    setPrimaryCtaLabel(b.primaryCtaLabel);
    setPrimaryCtaHref(b.primaryCtaHref);
    setSecondaryCtaLabel(b.secondaryCtaLabel);
    setSecondaryCtaHref(b.secondaryCtaHref);
    setSortOrder(b.sortOrder);
    setIsActive(b.isActive);
    setTimeout(() => {
      document
        .getElementById("banner-form-panel")
        ?.scrollIntoView({ behavior: "smooth", block: "start" });
      headlineInputRef.current?.focus({ preventScroll: true });
    }, 60);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!headline.trim()) {
      setErrorMsg("Headline wajib diisi.");
      return;
    }

    let finalImageUrl = imageUrl.trim() || "/images/image_1.png";

    if (!isAdmin || !user || !isSupabaseConfigured() || !usingLiveData) {
      const localUrl = previewUrl || finalImageUrl;
      if (editingId) {
        setBanners((prev) =>
          prev
            .map((item) =>
              item.id === editingId
                ? {
                    ...item,
                    headline: headline.trim(),
                    description: description.trim(),
                    imageUrl: localUrl,
                    imageAlt: imageAlt.trim() || headline.trim(),
                    primaryCtaLabel: primaryCtaLabel.trim() || "Explore",
                    primaryCtaHref: primaryCtaHref.trim() || "/shop",
                    secondaryCtaLabel: secondaryCtaLabel.trim() || "Join Free",
                    secondaryCtaHref: secondaryCtaHref.trim() || "/register",
                    sortOrder: Number(sortOrder) || 1,
                    isActive,
                  }
                : item
            )
            .sort((a, b) => a.sortOrder - b.sortOrder)
        );
        showToast("Banner diperbarui (Demo)");
      } else {
        setBanners((prev) =>
          [
            ...prev,
            {
              id: `demo-banner-${Date.now()}`,
              headline: headline.trim(),
              description: description.trim(),
              imageUrl: localUrl,
              imageAlt: imageAlt.trim() || headline.trim(),
              primaryCtaLabel: primaryCtaLabel.trim() || "Explore",
              primaryCtaHref: primaryCtaHref.trim() || "/shop",
              secondaryCtaLabel: secondaryCtaLabel.trim() || "Join Free",
              secondaryCtaHref: secondaryCtaHref.trim() || "/register",
              sortOrder: Number(sortOrder) || prev.length + 1,
              isActive,
            },
          ].sort((a, b) => a.sortOrder - b.sortOrder)
        );
        showToast("Banner ditambahkan (Demo)");
      }
      resetForm();
      return;
    }

    setSaving(true);
    setErrorMsg(null);
    try {
      if (imageFile) {
        const uploaded = await uploadUserImage("gallery", user.id, imageFile, {
          maxWidth: 1920,
          maxHeight: 1080,
          quality: 0.84,
          maxSizeKB: 450,
        });
        finalImageUrl = uploaded.publicUrl;
      }

      const payload = {
        headline: headline.trim(),
        description: description.trim(),
        image_url: finalImageUrl,
        image_alt: imageAlt.trim() || headline.trim(),
        primary_cta_label: primaryCtaLabel.trim() || "Explore",
        primary_cta_href: primaryCtaHref.trim() || "/shop",
        secondary_cta_label: secondaryCtaLabel.trim() || "Join Free",
        secondary_cta_href: secondaryCtaHref.trim() || "/register",
        sort_order: Number(sortOrder) || 1,
        is_active: isActive,
      };

      const supabase = createClient();
      if (editingId) {
        const { error } = await supabase
          .from("hero_banners")
          .update(payload)
          .eq("id", editingId);
        if (error) throw error;
        showToast("Hero banner diperbarui");
      } else {
        const { error } = await supabase.from("hero_banners").insert(payload);
        if (error) throw error;
        showToast("Hero banner baru ditambahkan");
      }

      await fetchBanners();
      resetForm();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Gagal menyimpan hero banner."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (b: BannerRow) => {
    const nextState = !b.isActive;
    if (!b.isLive || !isAdmin || !isSupabaseConfigured()) {
      setBanners((prev) =>
        prev.map((item) =>
          item.id === b.id ? { ...item, isActive: nextState } : item
        )
      );
      showToast(nextState ? "Banner diaktifkan (Demo)" : "Banner dinonaktifkan (Demo)");
      return;
    }

    setBusyId(b.id);
    const supabase = createClient();
    const { error } = await supabase
      .from("hero_banners")
      .update({ is_active: nextState })
      .eq("id", b.id);
    setBusyId(null);
    if (error) {
      setErrorMsg(error.message);
      return;
    }
    setBanners((prev) =>
      prev.map((item) =>
        item.id === b.id ? { ...item, isActive: nextState } : item
      )
    );
    showToast(nextState ? "Banner dipublikasikan" : "Banner disembunyikan");
  };

  const handleMove = async (index: number, delta: -1 | 1) => {
    const targetIdx = index + delta;
    if (targetIdx < 0 || targetIdx >= banners.length) return;

    const current = banners[index];
    const neighbor = banners[targetIdx];
    const nextList = [...banners];
    nextList[index] = { ...neighbor, sortOrder: current.sortOrder };
    nextList[targetIdx] = { ...current, sortOrder: neighbor.sortOrder };
    // Normalize strictly ascending if equal
    const normalized = nextList.map((item, idx) => ({
      ...item,
      sortOrder: idx + 1,
    }));
    setBanners(normalized);

    if (!current.isLive || !isAdmin || !isSupabaseConfigured()) return;

    const supabase = createClient();
    await Promise.all([
      supabase
        .from("hero_banners")
        .update({ sort_order: normalized[index].sortOrder })
        .eq("id", normalized[index].id),
      supabase
        .from("hero_banners")
        .update({ sort_order: normalized[targetIdx].sortOrder })
        .eq("id", normalized[targetIdx].id),
    ]);
    showToast("Urutan banner diperbarui");
  };

  const handleDelete = async (b: BannerRow) => {
    if (!b.isLive || !isAdmin || !isSupabaseConfigured()) {
      setBanners((prev) => prev.filter((item) => item.id !== b.id));
      if (editingId === b.id) resetForm();
      showToast("Banner dihapus (Demo)");
      return;
    }

    setBusyId(b.id);
    let warning: string | undefined;
    try {
      ({ warning } = await deleteStorageRecord("hero_banners", b.id));
    } catch (err) {
      setBusyId(null);
      setErrorMsg(err instanceof Error ? err.message : "Gagal menghapus banner.");
      return;
    }
    setBusyId(null);
    setBanners((prev) => prev.filter((item) => item.id !== b.id));
    if (editingId === b.id) resetForm();
    showToast(warning || "Banner dihapus");
  };

  const activeCount = banners.filter((b) => b.isActive).length;

  return (
    <div className="min-h-screen flex flex-col bg-surface">
      <Navbar />
      <AdminShell>
        {!authLoading && !isAdmin && isSupabaseConfigured() && (
          <div className="rounded-md bg-surface-container border border-primary/60 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-sm text-on-surface">
              Mode preview aktif. Masuk dengan akun ber-role <strong>admin</strong> untuk mengelola hero banner langsung di Supabase.
            </p>
            <Link
              href="/login?next=/admin/banners"
              className="px-4 py-2 rounded bg-primary hover:bg-primary-hover text-on-primary text-xs font-semibold uppercase tracking-wider shrink-0 w-fit"
            >
              Login Admin
            </Link>
          </div>
        )}

        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-outline pb-6">
          <div className="flex flex-col gap-1">
            <div className="flex flex-wrap items-center gap-2 mb-1">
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
                  onClick={fetchBanners}
                  disabled={refreshing}
                  className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-sm bg-surface-container border border-outline hover:border-outline-strong text-[11px] font-semibold uppercase tracking-wider text-on-surface-muted hover:text-on-surface cursor-pointer"
                >
                  <RefreshCw className={cn("w-3 h-3", refreshing && "animate-spin")} />
                  Refresh
                </button>
              )}
            </div>
            <h1 className="font-headline text-headline-lg-mobile lg:text-headline-lg uppercase text-on-surface">
              HERO BANNER MANAGEMENT
            </h1>
            <p className="font-body text-body-md text-on-surface-muted">
              Kelola slide carousel utama di halaman depan (otomatis terkompres ke WebP saat upload gambar).
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              resetForm();
              setTimeout(() => {
                document
                  .getElementById("banner-form-panel")
                  ?.scrollIntoView({ behavior: "smooth", block: "start" });
                headlineInputRef.current?.focus({ preventScroll: true });
              }, 60);
            }}
            className="inline-flex items-center justify-center gap-1.5 px-5 py-2 min-h-[40px] rounded bg-primary hover:bg-primary-hover text-on-primary font-label text-label-md uppercase tracking-wider transition-colors w-fit whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4 shrink-0" />
            <span>Tambah Banner</span>
          </button>
        </div>

        {/* KPIs */}
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
          <div className="bg-surface-container border border-outline rounded-lg p-4">
            <p className="font-label text-label-sm uppercase text-on-surface-muted">Total Banner</p>
            <p className="font-headline text-headline-lg text-on-surface tabular-nums mt-1">{banners.length}</p>
          </div>
          <div className="bg-surface-container border border-outline rounded-lg p-4">
            <p className="font-label text-label-sm uppercase text-on-surface-muted">Aktif di Homepage</p>
            <p className="font-headline text-headline-lg text-green-400 tabular-nums mt-1">{activeCount}</p>
          </div>
          <div className="bg-surface-container border border-outline rounded-lg p-4 col-span-2 lg:col-span-1">
            <p className="font-label text-label-sm uppercase text-on-surface-muted">Nonaktif / Draft</p>
            <p className="font-headline text-headline-lg text-on-surface-muted tabular-nums mt-1">
              {banners.length - activeCount}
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

        {/* Create / Edit Form */}
        <section
          id="banner-form-panel"
          className="scroll-mt-24 bg-surface-container border border-outline-strong rounded-lg p-5 sm:p-6 flex flex-col gap-5"
        >
          <div className="flex items-center justify-between gap-2 border-b border-outline pb-3">
            <h2 className="font-headline text-headline-md uppercase text-on-surface">
              {editingId ? "Edit Hero Banner" : "Tambah Hero Banner Baru"}
            </h2>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="text-xs font-semibold uppercase tracking-wider text-on-surface-muted hover:text-on-surface cursor-pointer"
              >
                Batal Edit
              </button>
            )}
          </div>

          <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-7 flex flex-col gap-4">
              <div className="flex flex-col gap-1">
                <label htmlFor="banner-headline" className="font-label text-label-sm uppercase text-on-surface-muted">
                  Headline
                </label>
                <input
                  ref={headlineInputRef}
                  id="banner-headline"
                  type="text"
                  required
                  value={headline}
                  onChange={(e) => setHeadline(e.target.value)}
                  placeholder="cth: FLY. BUILD. TRADE."
                  className="rounded bg-surface-deep border border-outline focus:border-secondary focus:ring-0 text-sm text-on-surface px-3 py-2"
                />
              </div>

              <div className="flex flex-col gap-1">
                <label htmlFor="banner-desc" className="font-label text-label-sm uppercase text-on-surface-muted">
                  Deskripsi
                </label>
                <textarea
                  id="banner-desc"
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Kalimat singkat yang muncul di bawah headline..."
                  className="rounded bg-surface-deep border border-outline focus:border-secondary focus:ring-0 text-sm text-on-surface px-3 py-2"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="flex flex-col gap-1">
                  <label htmlFor="banner-p-label" className="font-label text-label-sm uppercase text-on-surface-muted">
                    Primary CTA Label
                  </label>
                  <input
                    id="banner-p-label"
                    type="text"
                    value={primaryCtaLabel}
                    onChange={(e) => setPrimaryCtaLabel(e.target.value)}
                    className="rounded bg-surface-deep border border-outline focus:border-secondary focus:ring-0 text-sm text-on-surface px-3 py-2"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label htmlFor="banner-p-href" className="font-label text-label-sm uppercase text-on-surface-muted">
                    Primary CTA Link
                  </label>
                  <input
                    id="banner-p-href"
                    type="text"
                    value={primaryCtaHref}
                    onChange={(e) => setPrimaryCtaHref(e.target.value)}
                    placeholder="/shop"
                    className="rounded bg-surface-deep border border-outline focus:border-secondary focus:ring-0 text-sm text-on-surface px-3 py-2"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label htmlFor="banner-s-label" className="font-label text-label-sm uppercase text-on-surface-muted">
                    Secondary CTA Label
                  </label>
                  <input
                    id="banner-s-label"
                    type="text"
                    value={secondaryCtaLabel}
                    onChange={(e) => setSecondaryCtaLabel(e.target.value)}
                    className="rounded bg-surface-deep border border-outline focus:border-secondary focus:ring-0 text-sm text-on-surface px-3 py-2"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label htmlFor="banner-s-href" className="font-label text-label-sm uppercase text-on-surface-muted">
                    Secondary CTA Link
                  </label>
                  <input
                    id="banner-s-href"
                    type="text"
                    value={secondaryCtaHref}
                    onChange={(e) => setSecondaryCtaHref(e.target.value)}
                    placeholder="/register"
                    className="rounded bg-surface-deep border border-outline focus:border-secondary focus:ring-0 text-sm text-on-surface px-3 py-2"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
                <div className="flex flex-col gap-1">
                  <label htmlFor="banner-order" className="font-label text-label-sm uppercase text-on-surface-muted">
                    Urutan Slide
                  </label>
                  <input
                    id="banner-order"
                    type="number"
                    min={1}
                    value={sortOrder}
                    onChange={(e) => setSortOrder(Number(e.target.value) || 1)}
                    className="rounded bg-surface-deep border border-outline focus:border-secondary focus:ring-0 text-sm text-on-surface px-3 py-2 tabular-nums"
                  />
                </div>

                <label className="inline-flex items-center gap-2 text-sm text-on-surface mt-5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isActive}
                    onChange={(e) => setIsActive(e.target.checked)}
                    className="rounded bg-surface-deep border-outline-strong text-primary focus:ring-primary"
                  />
                  Tampilkan di Homepage (Aktif)
                </label>
              </div>
            </div>

            <div className="lg:col-span-5 flex flex-col gap-3">
              <span className="font-label text-label-sm uppercase text-on-surface-muted">
                Gambar Banner (Rekomendasi 1920×1080 / 16:9)
              </span>

              <div className="relative aspect-video rounded-md bg-surface-deep border border-outline overflow-hidden flex items-center justify-center">
                {previewUrl || imageUrl ? (
                  <>
                    <Image
                      src={previewUrl || imageUrl}
                      alt={imageAlt || headline || "Preview banner"}
                      fill
                      sizes="480px"
                      unoptimized={(previewUrl || imageUrl).startsWith("http") || (previewUrl || imageUrl).startsWith("blob:")}
                      className="object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-r from-surface/90 via-surface/50 to-transparent flex flex-col justify-center p-4">
                      <p className="font-headline text-xl uppercase text-on-surface line-clamp-1">
                        {headline || "HEADLINE BANNER"}
                      </p>
                      <p className="text-[11px] text-on-surface-muted line-clamp-2 max-w-[85%]">
                        {description || "Preview tampilan teks di atas banner."}
                      </p>
                    </div>
                  </>
                ) : (
                  <span className="text-xs text-on-surface-muted">Belum ada gambar dipilih</span>
                )}
              </div>

              <label className="inline-flex items-center justify-center gap-2 rounded bg-surface-deep border border-dashed border-outline-strong hover:border-secondary px-3 py-2.5 text-xs font-semibold uppercase tracking-wider text-on-surface cursor-pointer transition-colors">
                <Upload className="w-4 h-4 text-primary" />
                <span>{imageFile ? imageFile.name : "Upload Gambar (Auto WebP)"}</span>
                <input
                  type="file"
                  accept="image/*"
                  className="sr-only"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) setImageFile(f);
                  }}
                />
              </label>
              <p className="text-[11px] text-on-surface-muted">
                Rekomendasi: <strong className="text-on-surface">1920 × 700 px</strong> (landscape lebar, rasio ~16:6) • JPG/PNG/WebP.
              </p>

              <input
                type="text"
                value={imageUrl}
                onChange={(e) => {
                  setImageUrl(e.target.value);
                  if (!imageFile) setPreviewUrl(e.target.value);
                }}
                placeholder="Atau paste URL gambar (https://...)"
                className="rounded bg-surface-deep border border-outline focus:border-secondary focus:ring-0 text-xs text-on-surface px-3 py-2"
              />

              <input
                type="text"
                value={imageAlt}
                onChange={(e) => setImageAlt(e.target.value)}
                placeholder="Alt text gambar (opsional untuk SEO)"
                className="rounded bg-surface-deep border border-outline focus:border-secondary focus:ring-0 text-xs text-on-surface px-3 py-2"
              />

              <button
                type="submit"
                disabled={saving}
                className="mt-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded bg-primary hover:bg-primary-hover text-on-primary text-xs font-semibold uppercase tracking-wider cursor-pointer disabled:opacity-60"
              >
                {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                {editingId ? "Simpan Perubahan" : "Simpan Banner"}
              </button>
            </div>
          </form>
        </section>

        {/* Banner List */}
        <section className="flex flex-col gap-3">
          <h2 className="font-headline text-headline-md uppercase text-on-surface">
            Daftar Hero Banner ({banners.length})
          </h2>

          {banners.length === 0 ? (
            <div className="rounded-md bg-surface-container border border-dashed border-outline p-8 text-center text-sm text-on-surface-muted">
              Belum ada hero banner di database. Jalankan migration{" "}
              <code className="text-on-surface">20261222_hero_banners.sql</code> atau tambahkan banner baru di atas.
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {banners.map((b, idx) => (
                <div
                  key={b.id}
                  className={cn(
                    "rounded-lg bg-surface-container border p-4 flex flex-col md:flex-row md:items-center gap-4",
                    b.isActive ? "border-outline" : "border-outline opacity-70"
                  )}
                >
                  <div className="relative w-full md:w-48 aspect-video rounded bg-surface-deep border border-outline overflow-hidden shrink-0">
                    <Image
                      src={b.imageUrl}
                      alt={b.imageAlt || b.headline}
                      fill
                      sizes="192px"
                      unoptimized={b.imageUrl.startsWith("http") || b.imageUrl.startsWith("blob:")}
                      className="object-cover"
                    />
                    <span className="absolute top-2 left-2 px-1.5 py-0.5 rounded-sm bg-surface-deep/90 border border-outline text-[10px] font-bold uppercase text-on-surface tabular-nums">
                      #{idx + 1}
                    </span>
                  </div>

                  <div className="flex-1 min-w-0 flex flex-col gap-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-headline text-headline-sm uppercase text-on-surface truncate">
                        {b.headline}
                      </h3>
                      <span
                        className={cn(
                          "px-2 py-0.5 rounded-sm text-[10px] font-semibold uppercase",
                          b.isActive
                            ? "bg-success/20 text-green-400"
                            : "bg-surface-deep border border-outline text-on-surface-muted"
                        )}
                      >
                        {b.isActive ? "Aktif" : "Nonaktif"}
                      </span>
                    </div>
                    <p className="text-xs text-on-surface-muted line-clamp-2">
                      {b.description}
                    </p>
                    <p className="text-[11px] text-on-surface-muted mt-1">
                      CTA: <strong className="text-on-surface">{b.primaryCtaLabel}</strong> ({b.primaryCtaHref}) •{" "}
                      <strong className="text-on-surface">{b.secondaryCtaLabel}</strong> ({b.secondaryCtaHref})
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => handleMove(idx, -1)}
                      aria-label="Naikkan urutan"
                      className="p-2 rounded bg-surface-deep border border-outline hover:border-secondary disabled:opacity-30 cursor-pointer"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === banners.length - 1}
                      onClick={() => handleMove(idx, 1)}
                      aria-label="Turunkan urutan"
                      className="p-2 rounded bg-surface-deep border border-outline hover:border-secondary disabled:opacity-30 cursor-pointer"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={busyId === b.id}
                      onClick={() => handleToggleActive(b)}
                      aria-label={b.isActive ? "Sembunyikan banner" : "Aktifkan banner"}
                      className="p-2 rounded bg-surface-deep border border-outline hover:border-secondary cursor-pointer"
                    >
                      {b.isActive ? (
                        <Eye className="w-3.5 h-3.5 text-green-400" />
                      ) : (
                        <EyeOff className="w-3.5 h-3.5 text-on-surface-muted" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleEdit(b)}
                      aria-label="Edit banner"
                      className="p-2 rounded bg-surface-deep border border-outline hover:border-secondary cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={busyId === b.id}
                      onClick={() => handleDelete(b)}
                      aria-label="Hapus banner"
                      className="p-2 rounded bg-surface-deep border border-outline hover:border-primary hover:text-primary cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </AdminShell>
      <Footer />
    </div>
  );
}

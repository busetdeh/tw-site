"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  Calendar,
  ExternalLink,
  Loader2,
  MapPin,
  Plus,
  Star,
  Upload,
} from "lucide-react";
import { useAuth } from "@/components/auth/auth-context";
import { AdminShell } from "@/components/admin/admin-sub-nav";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { Pagination } from "@/components/ui/pagination";
import { DEMO_NEWS_POSTS, type NewsCategory } from "@/data/news";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { deleteStorageRecord, uploadUserImage } from "@/lib/supabase/storage";
import { cn } from "@/lib/utils";

interface AdminNewsRow {
  id: string;
  slug: string;
  title: string;
  category: NewsCategory;
  categoryLabel: string;
  summary: string;
  content: string;
  coverImage: string;
  imageAlt: string;
  location: string;
  publishedAt: string;
  authorName: string;
  readMinutes: number;
  isFeatured: boolean;
  isPublished: boolean;
  isLive?: boolean;
}

const CATEGORY_OPTIONS: { value: NewsCategory; label: string }[] = [
  { value: "recap", label: "Event Recap" },
  { value: "rules", label: "Race Rules" },
  { value: "gear", label: "Gear & Tech" },
  { value: "chapter", label: "Chapter News" },
];

const CATEGORY_LABEL_MAP: Record<NewsCategory, string> = {
  recap: "Event Recap",
  rules: "Race Rules",
  gear: "Gear & Tech",
  chapter: "Chapter News",
};

const INITIAL_DEMO_ROWS: AdminNewsRow[] = DEMO_NEWS_POSTS.map((p) => ({
  id: p.id,
  slug: p.slug,
  title: p.title,
  category: p.category,
  categoryLabel: p.categoryLabel,
  summary: p.summary,
  content: p.content,
  coverImage: p.coverImage,
  imageAlt: p.imageAlt,
  location: p.location,
  publishedAt: p.publishedAt,
  authorName: p.authorName,
  readMinutes: p.readMinutes,
  isFeatured: p.isFeatured,
  isPublished: true,
}));

function makeSlug(title: string): string {
  const base = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 52);
  return `${base || "news"}-${Math.random().toString(36).slice(2, 6)}`;
}

function toDatetimeLocal(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return new Date().toISOString().slice(0, 16);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function formatDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

const NEWS_PER_PAGE = 10;

export default function AdminNewsPage() {
  const { user, profile, loading: authLoading } = useAuth();
  const isAdmin = profile?.role === "admin";

  const [posts, setPosts] = useState<AdminNewsRow[]>(INITIAL_DEMO_ROWS);
  const [usingLiveData, setUsingLiveData] = useState(false);
  const [filter, setFilter] = useState<"all" | "published" | "draft" | NewsCategory>("all");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(NEWS_PER_PAGE);

  // Form state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<NewsCategory>("recap");
  const [location, setLocation] = useState("Jakarta");
  const [authorName, setAuthorName] = useState("Throttle Warriors");
  const [readMinutes, setReadMinutes] = useState("4");
  const [publishedAt, setPublishedAt] = useState(() =>
    new Date().toISOString().slice(0, 16)
  );
  const [summary, setSummary] = useState("");
  const [content, setContent] = useState("");
  const [imageAlt, setImageAlt] = useState("");
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [isFeatured, setIsFeatured] = useState(false);
  const [isPublished, setIsPublished] = useState(true);

  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const titleInputRef = useRef<HTMLInputElement>(null);

  const showToast = (msg: string) => {
    setErrorMsg(null);
    setToast(msg);
    setTimeout(() => setToast((prev) => (prev === msg ? null : prev)), 2500);
  };

  const fetchPosts = useCallback(async () => {
    if (!isSupabaseConfigured()) return;
    const supabase = createClient();
    const { data, error } = await supabase
      .from("news_posts")
      .select("*")
      .order("published_at", { ascending: false });

    if (error || !data || data.length === 0) {
      setUsingLiveData(false);
      return;
    }

    setPosts(
      data.map((p) => ({
        id: p.id,
        slug: p.slug,
        title: p.title,
        category: p.category as NewsCategory,
        categoryLabel: p.category_label,
        summary: p.summary,
        content: p.content,
        coverImage: p.cover_image || "/images/events/image_1.png",
        imageAlt: p.image_alt || p.title,
        location: p.location || "Indonesia",
        publishedAt: p.published_at,
        authorName: p.author_name || "Throttle Warriors",
        readMinutes: p.read_minutes || 4,
        isFeatured: Boolean(p.is_featured),
        isPublished: Boolean(p.is_published),
        isLive: true,
      }))
    );
    setUsingLiveData(true);
  }, []);

  useEffect(() => {
    if (isAdmin) {
      fetchPosts();
    }
  }, [isAdmin, fetchPosts]);

  const resetForm = () => {
    setEditingId(null);
    setTitle("");
    setCategory("recap");
    setLocation("Jakarta");
    setAuthorName(profile?.full_name || profile?.callsign || "Throttle Warriors");
    setReadMinutes("4");
    setPublishedAt(new Date().toISOString().slice(0, 16));
    setSummary("");
    setContent("");
    setImageAlt("");
    setCoverFile(null);
    setIsFeatured(false);
    setIsPublished(true);
  };

  const focusForm = () => {
    setTimeout(() => {
      document
        .getElementById("news-form-panel")
        ?.scrollIntoView({ behavior: "smooth", block: "start" });
      titleInputRef.current?.focus({ preventScroll: true });
    }, 60);
  };

  const handleEdit = (post: AdminNewsRow) => {
    setEditingId(post.id);
    setTitle(post.title);
    setCategory(post.category);
    setLocation(post.location);
    setAuthorName(post.authorName);
    setReadMinutes(String(post.readMinutes));
    setPublishedAt(toDatetimeLocal(post.publishedAt));
    setSummary(post.summary);
    setContent(post.content);
    setImageAlt(post.imageAlt);
    setCoverFile(null);
    setIsFeatured(post.isFeatured);
    setIsPublished(post.isPublished);
    focusForm();
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    const cleanSummary = summary.trim();
    const cleanContent = content.trim();
    if (!cleanTitle || !cleanSummary || !cleanContent) {
      setErrorMsg("Judul, ringkasan, dan isi artikel wajib diisi.");
      return;
    }

    const categoryLabel = CATEGORY_LABEL_MAP[category];
    const isoDate = new Date(publishedAt).toISOString();
    const mins = Math.max(1, Number(readMinutes) || 4);

    if (!user || !isAdmin || !isSupabaseConfigured()) {
      if (editingId) {
        setPosts((prev) =>
          prev.map((p) =>
            p.id === editingId
              ? {
                  ...p,
                  title: cleanTitle,
                  category,
                  categoryLabel,
                  location: location.trim() || "Indonesia",
                  authorName: authorName.trim() || "Throttle Warriors",
                  readMinutes: mins,
                  publishedAt: isoDate,
                  summary: cleanSummary,
                  content: cleanContent,
                  imageAlt: imageAlt.trim() || cleanTitle,
                  isFeatured,
                  isPublished,
                }
              : p
          )
        );
        showToast("Artikel diperbarui (Demo)");
      } else {
        setPosts((prev) => [
          {
            id: `news-${Date.now()}`,
            slug: makeSlug(cleanTitle),
            title: cleanTitle,
            category,
            categoryLabel,
            location: location.trim() || "Indonesia",
            authorName: authorName.trim() || "Throttle Warriors",
            readMinutes: mins,
            publishedAt: isoDate,
            summary: cleanSummary,
            content: cleanContent,
            coverImage: "/images/events/image_1.png",
            imageAlt: imageAlt.trim() || cleanTitle,
            isFeatured,
            isPublished,
          },
          ...prev,
        ]);
        showToast("Artikel ditambahkan (Demo)");
      }
      resetForm();
      return;
    }

    setSaving(true);
    setErrorMsg(null);
    try {
      const supabase = createClient();
      let coverUrl: string | undefined;

      if (coverFile) {
        const uploaded = await uploadUserImage("gallery", user.id, coverFile, {
          maxWidth: 1440,
          quality: 0.85,
        });
        coverUrl = uploaded.publicUrl;
      }

      const existing = posts.find((p) => p.id === editingId);
      if (editingId && existing?.isLive) {
        const payload: Record<string, unknown> = {
          title: cleanTitle,
          category,
          category_label: categoryLabel,
          location: location.trim() || "Indonesia",
          author_name: authorName.trim() || "Throttle Warriors",
          read_minutes: mins,
          published_at: isoDate,
          summary: cleanSummary,
          content: cleanContent,
          image_alt: imageAlt.trim() || cleanTitle,
          is_featured: isFeatured,
          is_published: isPublished,
        };
        if (coverUrl) payload.cover_image = coverUrl;

        const { error } = await supabase
          .from("news_posts")
          .update(payload)
          .eq("id", editingId);
        if (error) throw error;
        showToast("Artikel diperbarui");
      } else {
        const { error } = await supabase.from("news_posts").insert({
          slug: makeSlug(cleanTitle),
          title: cleanTitle,
          category,
          category_label: categoryLabel,
          location: location.trim() || "Indonesia",
          author_name: authorName.trim() || "Throttle Warriors",
          read_minutes: mins,
          published_at: isoDate,
          summary: cleanSummary,
          content: cleanContent,
          cover_image: coverUrl || "/images/events/image_1.png",
          image_alt: imageAlt.trim() || cleanTitle,
          is_featured: isFeatured,
          is_published: isPublished,
        });
        if (error) throw error;
        showToast("Artikel ditambahkan");
      }

      resetForm();
      await fetchPosts();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Gagal menyimpan artikel.");
    } finally {
      setSaving(false);
    }
  };

  const handleTogglePublished = async (post: AdminNewsRow) => {
    const nextVal = !post.isPublished;
    if (!post.isLive || !isAdmin || !isSupabaseConfigured()) {
      setPosts((prev) =>
        prev.map((p) => (p.id === post.id ? { ...p, isPublished: nextVal } : p))
      );
      showToast(nextVal ? "Artikel dipublikasikan (Demo)" : "Disimpan ke Draft (Demo)");
      return;
    }

    const supabase = createClient();
    const { error } = await supabase
      .from("news_posts")
      .update({ is_published: nextVal })
      .eq("id", post.id);
    if (error) {
      setErrorMsg(error.message);
      return;
    }
    setPosts((prev) =>
      prev.map((p) => (p.id === post.id ? { ...p, isPublished: nextVal } : p))
    );
    showToast(nextVal ? "Artikel dipublikasikan" : "Disimpan ke Draft");
  };

  const handleToggleFeatured = async (post: AdminNewsRow) => {
    const nextVal = !post.isFeatured;
    if (!post.isLive || !isAdmin || !isSupabaseConfigured()) {
      setPosts((prev) =>
        prev.map((p) => (p.id === post.id ? { ...p, isFeatured: nextVal } : p))
      );
      showToast(nextVal ? "Ditandai Featured (Demo)" : "Hapus Featured (Demo)");
      return;
    }

    const supabase = createClient();
    const { error } = await supabase
      .from("news_posts")
      .update({ is_featured: nextVal })
      .eq("id", post.id);
    if (error) {
      setErrorMsg(error.message);
      return;
    }
    setPosts((prev) =>
      prev.map((p) => (p.id === post.id ? { ...p, isFeatured: nextVal } : p))
    );
    showToast(nextVal ? "Ditandai Featured" : "Featured dihapus");
  };

  const handleDelete = async (post: AdminNewsRow) => {
    if (!window.confirm(`Hapus artikel "${post.title}"?`)) return;

    if (!post.isLive || !isAdmin || !isSupabaseConfigured()) {
      setPosts((prev) => prev.filter((p) => p.id !== post.id));
      if (editingId === post.id) resetForm();
      showToast("Artikel dihapus (Demo)");
      return;
    }

    try {
      const result = await deleteStorageRecord("news_posts", post.id);
      setPosts((prev) => prev.filter((p) => p.id !== post.id));
      if (editingId === post.id) resetForm();
      showToast(result.warning || "Artikel dihapus");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Gagal menghapus artikel.");
    }
  };

  const filtered = posts.filter((p) => {
    if (filter === "published") return p.isPublished;
    if (filter === "draft") return !p.isPublished;
    if (filter !== "all") return p.category === filter;
    return true;
  });

  const publishedCount = posts.filter((p) => p.isPublished).length;
  const draftCount = posts.filter((p) => !p.isPublished).length;
  const featuredCount = posts.filter((p) => p.isFeatured).length;

  return (
    <div className="min-h-screen flex flex-col bg-surface">
      <Navbar />
      <AdminShell>
        {!authLoading && !isAdmin && isSupabaseConfigured() && (
          <div className="rounded-md bg-surface-container border border-primary/60 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-sm text-on-surface">
              Mode preview aktif. Login dengan akun ber-role <strong>admin</strong> untuk mengelola berita &amp; artikel langsung di Supabase.
            </p>
            <Link
              href="/login?next=/admin/news"
              className="px-4 py-2 rounded bg-primary hover:bg-primary-hover text-on-primary text-xs font-semibold uppercase tracking-wider shrink-0 w-fit"
            >
              Login Admin
            </Link>
          </div>
        )}

        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-outline pb-6">
          <div className="flex flex-col gap-1">
            <span className="px-2 py-0.5 rounded-sm bg-surface-container border border-outline text-[11px] font-semibold uppercase tracking-wider text-on-surface-muted w-fit">
              {usingLiveData ? "Supabase Live" : "Demo Data"}
            </span>
            <h1 className="font-headline text-headline-lg-mobile lg:text-headline-lg uppercase text-on-surface">
              NEWS &amp; BLOG MANAGEMENT
            </h1>
            <p className="font-body text-body-md text-on-surface-muted">
              Kelola artikel recap event, aturan lomba, review gear, dan berita chapter Throttle Warriors.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              resetForm();
              focusForm();
            }}
            className="inline-flex items-center justify-center gap-1.5 px-6 py-2 min-h-[40px] rounded bg-primary hover:bg-primary-hover text-on-primary font-label text-label-md uppercase tracking-wider transition-colors w-fit whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4 shrink-0" />
            <span>Tambah Berita Baru</span>
          </button>
        </div>

        {/* KPI Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-surface-container border border-outline rounded-lg p-4 flex flex-col gap-1">
            <span className="font-label text-label-sm uppercase text-on-surface-muted">
              Total Artikel
            </span>
            <span className="font-headline text-headline-lg text-on-surface tabular-nums">
              {posts.length}
            </span>
          </div>
          <div className="bg-surface-container border border-outline rounded-lg p-4 flex flex-col gap-1">
            <span className="font-label text-label-sm uppercase text-on-surface-muted">
              Published
            </span>
            <span className="font-headline text-headline-lg text-on-surface tabular-nums">
              {publishedCount}
            </span>
          </div>
          <div className="bg-surface-container border border-outline rounded-lg p-4 flex flex-col gap-1">
            <span className="font-label text-label-sm uppercase text-on-surface-muted">
              Draft
            </span>
            <span className="font-headline text-headline-lg text-on-surface-muted tabular-nums">
              {draftCount}
            </span>
          </div>
          <div className="bg-surface-container border border-outline rounded-lg p-4 flex flex-col gap-1">
            <span className="font-label text-label-sm uppercase text-primary">
              Featured
            </span>
            <span className="font-headline text-headline-lg text-primary tabular-nums">
              {featuredCount}
            </span>
          </div>
        </div>

        {/* Create / Edit Form */}
        <section
          id="news-form-panel"
          aria-label="Form tambah atau edit berita"
          className="scroll-mt-24 bg-surface-container border border-outline-strong rounded-lg p-6 flex flex-col gap-4"
        >
          <div className="flex items-center justify-between gap-2 border-b border-outline pb-2">
            <h2 className="font-headline text-headline-sm uppercase text-on-surface">
              {editingId ? "EDIT ARTIKEL" : "TAMBAH ARTIKEL BARU"}
            </h2>
            {toast && (
              <span className="px-2.5 py-1 rounded-sm bg-secondary text-on-secondary font-label text-label-sm uppercase">
                {toast}
              </span>
            )}
          </div>

          {errorMsg && (
            <div role="alert" className="p-3 rounded bg-surface border border-primary/60 text-xs text-primary">
              {errorMsg}
            </div>
          )}

          <form onSubmit={handleSave} className="grid grid-cols-1 md:grid-cols-6 gap-4 items-end">
            <div className="md:col-span-4 flex flex-col gap-1">
              <label htmlFor="news-title" className="font-label text-label-sm uppercase text-on-surface-muted">
                Judul Artikel
              </label>
              <input
                ref={titleInputRef}
                id="news-title"
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="cth: TW Night Series Round 2 — Jadwal & Aturan Baterai"
                className="rounded bg-surface-deep border border-outline focus:border-secondary focus:ring-0 text-on-surface text-sm px-3 py-2"
              />
            </div>

            <div className="md:col-span-2 flex flex-col gap-1">
              <label htmlFor="news-cat" className="font-label text-label-sm uppercase text-on-surface-muted">
                Kategori
              </label>
              <select
                id="news-cat"
                value={category}
                onChange={(e) => setCategory(e.target.value as NewsCategory)}
                className="rounded bg-surface-deep border border-outline focus:border-secondary focus:ring-0 text-on-surface text-sm px-3 py-2"
              >
                {CATEGORY_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-2 flex flex-col gap-1">
              <label htmlFor="news-location" className="font-label text-label-sm uppercase text-on-surface-muted">
                Lokasi
              </label>
              <input
                id="news-location"
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="Jakarta / Bandung / Indonesia"
                className="rounded bg-surface-deep border border-outline focus:border-secondary focus:ring-0 text-on-surface text-sm px-3 py-2"
              />
            </div>

            <div className="md:col-span-2 flex flex-col gap-1">
              <label htmlFor="news-author" className="font-label text-label-sm uppercase text-on-surface-muted">
                Penulis
              </label>
              <input
                id="news-author"
                type="text"
                value={authorName}
                onChange={(e) => setAuthorName(e.target.value)}
                placeholder="Throttle Warriors"
                className="rounded bg-surface-deep border border-outline focus:border-secondary focus:ring-0 text-on-surface text-sm px-3 py-2"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label htmlFor="news-read" className="font-label text-label-sm uppercase text-on-surface-muted">
                Menit Baca
              </label>
              <input
                id="news-read"
                type="number"
                min={1}
                value={readMinutes}
                onChange={(e) => setReadMinutes(e.target.value)}
                className="rounded bg-surface-deep border border-outline focus:border-secondary focus:ring-0 text-on-surface text-sm px-3 py-2 tabular-nums"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label htmlFor="news-date" className="font-label text-label-sm uppercase text-on-surface-muted">
                Tgl Publish
              </label>
              <input
                id="news-date"
                type="datetime-local"
                value={publishedAt}
                onChange={(e) => setPublishedAt(e.target.value)}
                className="rounded bg-surface-deep border border-outline focus:border-secondary focus:ring-0 text-on-surface text-xs px-2 py-2.5 tabular-nums"
              />
            </div>

            <div className="md:col-span-6 flex flex-col gap-1">
              <label htmlFor="news-summary" className="font-label text-label-sm uppercase text-on-surface-muted">
                Ringkasan (Summary)
              </label>
              <textarea
                id="news-summary"
                rows={2}
                required
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
                placeholder="Ringkasan singkat yang tampil di kartu berita..."
                className="rounded bg-surface-deep border border-outline focus:border-secondary focus:ring-0 text-on-surface text-sm px-3 py-2"
              />
            </div>

            <div className="md:col-span-6 flex flex-col gap-1">
              <label htmlFor="news-content" className="font-label text-label-sm uppercase text-on-surface-muted">
                Isi Artikel Lengkap
              </label>
              <textarea
                id="news-content"
                rows={5}
                required
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="Tulis isi artikel lengkap di sini (pisahkan paragraf dengan Enter)..."
                className="rounded bg-surface-deep border border-outline focus:border-secondary focus:ring-0 text-on-surface text-sm px-3 py-2"
              />
            </div>

            <div className="md:col-span-2 flex flex-col gap-1">
              <label htmlFor="news-alt" className="font-label text-label-sm uppercase text-on-surface-muted">
                Alt Text Cover
              </label>
              <input
                id="news-alt"
                type="text"
                value={imageAlt}
                onChange={(e) => setImageAlt(e.target.value)}
                placeholder="Deskripsi singkat foto"
                className="rounded bg-surface-deep border border-outline focus:border-secondary focus:ring-0 text-on-surface text-sm px-3 py-2"
              />
            </div>

            <div className="md:col-span-2 flex flex-wrap items-center gap-4 pb-1">
              <label className="inline-flex items-center gap-2 text-xs text-on-surface cursor-pointer">
                <input
                  type="checkbox"
                  checked={isPublished}
                  onChange={(e) => setIsPublished(e.target.checked)}
                  className="rounded bg-surface-deep border-outline text-primary focus:ring-0"
                />
                <span>Publish</span>
              </label>
              <label className="inline-flex items-center gap-2 text-xs text-on-surface cursor-pointer">
                <input
                  type="checkbox"
                  checked={isFeatured}
                  onChange={(e) => setIsFeatured(e.target.checked)}
                  className="rounded bg-surface-deep border-outline text-primary focus:ring-0"
                />
                <span>Featured</span>
              </label>
              {isAdmin && (
                <div className="flex flex-col gap-1">
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-outline-strong bg-surface-deep hover:border-secondary text-xs text-on-surface cursor-pointer w-fit">
                    <Upload className="w-3.5 h-3.5" />
                    <span>{coverFile ? coverFile.name : "Cover WebP"}</span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={(e) => setCoverFile(e.target.files?.[0] ?? null)}
                      className="sr-only"
                    />
                  </label>
                  <span className="text-[11px] text-on-surface-muted">
                    Rekomendasi: <strong className="text-on-surface">1280 × 720 px</strong> (rasio 16:9 landscape)
                  </span>
                </div>
              )}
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
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2" role="tablist">
            {(
              [
                { id: "all", label: "Semua" },
                { id: "published", label: "Published" },
                { id: "draft", label: "Draft" },
                { id: "recap", label: "Event Recap" },
                { id: "rules", label: "Race Rules" },
                { id: "gear", label: "Gear & Tech" },
                { id: "chapter", label: "Chapter News" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={filter === tab.id}
                onClick={() => setFilter(tab.id)}
                className={cn(
                  "px-3 py-1.5 rounded-sm font-label text-label-sm uppercase tracking-wider transition-colors cursor-pointer",
                  filter === tab.id
                    ? "bg-primary text-on-primary"
                    : "bg-surface-container border border-outline hover:border-outline-strong text-on-surface-muted"
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>
          <span className="font-body text-body-sm text-on-surface-muted tabular-nums whitespace-nowrap">
            {filtered.length} artikel
          </span>
        </div>

        {/* Table */}
        <div className="bg-surface-container border border-outline rounded-lg overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-outline bg-surface-container-high">
                <th className="px-6 py-4 font-label text-label-sm uppercase text-on-surface-muted">
                  Artikel
                </th>
                <th className="px-4 py-4 font-label text-label-sm uppercase text-on-surface-muted">
                  Info
                </th>
                <th className="px-4 py-4 font-label text-label-sm uppercase text-on-surface-muted">
                  Status
                </th>
                <th className="px-6 py-4 font-label text-label-sm uppercase text-on-surface-muted text-right">
                  Aksi
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline">
              {filtered
                .slice(
                  (Math.min(currentPage, Math.max(1, Math.ceil(filtered.length / pageSize))) - 1) *
                    pageSize,
                  Math.min(currentPage, Math.max(1, Math.ceil(filtered.length / pageSize))) *
                    pageSize
                )
                .map((post) => (
                <tr key={post.id} className="hover:bg-surface-container-high/50">
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-4">
                      <div className="relative w-16 h-11 rounded overflow-hidden border border-outline bg-surface-deep shrink-0">
                        <Image
                          src={post.coverImage}
                          alt={post.imageAlt}
                          fill
                          sizes="64px"
                          unoptimized={post.coverImage.startsWith("http")}
                          className="object-cover"
                        />
                      </div>
                      <div className="flex flex-col min-w-0">
                        <span className="font-title text-title-md text-on-surface line-clamp-1">
                          {post.title}
                        </span>
                        <span className="text-[11px] font-semibold uppercase text-primary">
                          {post.categoryLabel}
                        </span>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-4 text-xs text-on-surface-muted whitespace-nowrap">
                    <div className="flex flex-col gap-0.5">
                      <span className="inline-flex items-center gap-1 text-on-surface tabular-nums">
                        <Calendar className="w-3.5 h-3.5 text-primary" />
                        {formatDate(post.publishedAt)}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5" />
                        {post.location} • {post.readMinutes} min
                      </span>
                    </div>
                  </td>
                  <td className="px-4 py-4 whitespace-nowrap">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleTogglePublished(post)}
                        className={cn(
                          "px-2 py-1 rounded-sm font-label text-label-sm uppercase cursor-pointer",
                          post.isPublished
                            ? "bg-secondary text-on-secondary"
                            : "bg-tertiary text-on-tertiary border border-outline-strong"
                        )}
                      >
                        {post.isPublished ? "Published" : "Draft"}
                      </button>
                      <button
                        type="button"
                        title="Toggle Featured"
                        aria-label={`Toggle featured for ${post.title}`}
                        onClick={() => handleToggleFeatured(post)}
                        className={cn(
                          "p-1.5 rounded-sm border cursor-pointer transition-colors",
                          post.isFeatured
                            ? "border-primary bg-primary/20 text-primary"
                            : "border-outline text-on-surface-muted hover:text-on-surface"
                        )}
                      >
                        <Star className={cn("w-3.5 h-3.5", post.isFeatured && "fill-current")} />
                      </button>
                    </div>
                  </td>
                  <td className="px-6 py-4 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1.5">
                      {post.isPublished && (
                        <Link
                          href={`/news/${post.slug}`}
                          title="Lihat halaman artikel"
                          className="p-1.5 rounded border border-outline-strong hover:border-secondary text-on-surface-muted hover:text-on-surface"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </Link>
                      )}
                      <button
                        type="button"
                        onClick={() => handleEdit(post)}
                        className="px-3 py-1.5 rounded border border-outline-strong hover:border-secondary text-on-surface font-label text-label-sm uppercase cursor-pointer"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(post)}
                        className="px-3 py-1.5 rounded border border-outline-strong hover:border-primary text-on-surface-muted hover:text-on-surface font-label text-label-sm uppercase cursor-pointer"
                      >
                        Hapus
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Pagination
          currentPage={Math.min(
            currentPage,
            Math.max(1, Math.ceil(filtered.length / pageSize))
          )}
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

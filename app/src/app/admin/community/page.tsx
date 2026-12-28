"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  AlertTriangle,
  ExternalLink,
  EyeOff,
  Flag,
  Loader2,
  MessageSquare,
  Pin,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { Pagination } from "@/components/ui/pagination";
import { AdminShell } from "@/components/admin/admin-sub-nav";
import { CommunityWordFilter } from "@/components/admin/community-word-filter";
import { useAuth } from "@/components/auth/auth-context";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { deleteStorageRecord } from "@/lib/supabase/storage";
import {
  COMMUNITY_TAG_LABELS,
  DEMO_COMMUNITY_POSTS,
  MODERATION_STATUS_LABELS,
  formatRelativeTime,
  type FeedAuthor,
} from "@/lib/community";
import type {
  CommunityModerationStatus,
  CommunityPost,
} from "@/types/database";
import { cn } from "@/lib/utils";

interface AdminPostRow extends CommunityPost {
  author: FeedAuthor;
}

const MOD_POSTS_PER_PAGE = 10;

export default function AdminCommunityModerationPage() {
  const { user, profile } = useAuth();
  const isAdmin = profile?.role === "admin";
  const supabaseReady = isSupabaseConfigured();

  const [activeTab, setActiveTab] = useState<"posts" | "filter">("posts");
  const [rows, setRows] = useState<AdminPostRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [usingDemo, setUsingDemo] = useState(false);
  const [filterStatus, setFilterStatus] = useState<
    "all" | CommunityModerationStatus
  >("all");
  const [query, setQuery] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(MOD_POSTS_PER_PAGE);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setErrorMsg(null);
    setToast(msg);
    setTimeout(() => setToast((prev) => (prev === msg ? null : prev)), 2500);
  };

  const loadRows = useCallback(async () => {
    if (!supabaseReady) {
      setRows(
        DEMO_COMMUNITY_POSTS.flatMap((p) => [p, ...p.replies]).map((p) => ({
          id: p.id,
          author_id: p.author_id,
          parent_id: p.parent_id,
          content: p.content,
          tag: p.tag,
          images: p.images,
          moderation_status: p.moderation_status,
          moderation_note: p.moderation_note,
          moderated_by: null,
          moderated_at: null,
          created_at: p.created_at,
          updated_at: p.created_at,
          author: p.author,
        }))
      );
      setUsingDemo(true);
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("community_posts")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(300);

      if (error) {
        setUsingDemo(true);
        setRows(
          DEMO_COMMUNITY_POSTS.flatMap((p) => [p, ...p.replies]).map((p) => ({
            id: p.id,
            author_id: p.author_id,
            parent_id: p.parent_id,
            content: p.content,
            tag: p.tag,
            images: p.images,
            moderation_status: p.moderation_status,
            moderation_note: p.moderation_note,
            moderated_by: null,
            moderated_at: null,
            created_at: p.created_at,
            updated_at: p.created_at,
            author: p.author,
          }))
        );
        return;
      }

      const posts = (data ?? []) as CommunityPost[];
      setUsingDemo(false);

      const authorIds = Array.from(new Set(posts.map((p) => p.author_id)));
      const authorMap = new Map<string, FeedAuthor>();
      if (authorIds.length > 0) {
        const { data: profs } = await supabase
          .from("profiles")
          .select("id, callsign, full_name, city_name, avatar_url")
          .in("id", authorIds);
        for (const prof of (profs ?? []) as FeedAuthor[]) {
          authorMap.set(prof.id, prof);
        }
      }

      setRows(
        posts.map((p) => ({
          ...p,
          images: Array.isArray(p.images) ? p.images : [],
          author: authorMap.get(p.author_id) ?? {
            id: p.author_id,
            callsign: "pilot",
            full_name: "TW Pilot",
            city_name: null,
            avatar_url: null,
          },
        }))
      );
      setNotes((prev) => {
        const next = { ...prev };
        for (const p of posts) {
          if (next[p.id] === undefined) next[p.id] = p.moderation_note || "";
        }
        return next;
      });
    } finally {
      setLoading(false);
    }
  }, [supabaseReady]);

  useEffect(() => {
    loadRows();
  }, [loadRows]);

  const counts = useMemo(() => {
    return {
      all: rows.length,
      active: rows.filter((r) => r.moderation_status === "active").length,
      warning: rows.filter((r) => r.moderation_status === "warning").length,
      removed: rows.filter((r) => r.moderation_status === "removed").length,
    };
  }, [rows]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter((r) => {
      if (filterStatus !== "all" && r.moderation_status !== filterStatus) {
        return false;
      }
      if (!q) return true;
      return (
        r.content.toLowerCase().includes(q) ||
        r.author.callsign.toLowerCase().includes(q) ||
        (r.moderation_note || "").toLowerCase().includes(q)
      );
    });
  }, [rows, filterStatus, query]);

  const updateModeration = async (
    id: string,
    status: CommunityModerationStatus
  ) => {
    const note = status === "active" ? null : (notes[id] || "").trim() || null;

    if (!supabaseReady || usingDemo) {
      setRows((prev) =>
        prev.map((r) =>
          r.id === id
            ? { ...r, moderation_status: status, moderation_note: note }
            : r
        )
      );
      showToast(`Status diubah ke ${MODERATION_STATUS_LABELS[status]} (Demo)`);
      return;
    }

    setBusyId(id);
    setErrorMsg(null);
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("community_posts")
        .update({
          moderation_status: status,
          moderation_note: note,
          moderated_by: user?.id ?? null,
          moderated_at: new Date().toISOString(),
        })
        .eq("id", id);
      if (error) throw error;
      showToast(`Status diubah ke ${MODERATION_STATUS_LABELS[status]}`);
      await loadRows();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Gagal memperbarui status."
      );
    } finally {
      setBusyId(null);
    }
  };

  const togglePin = async (row: AdminPostRow) => {
    const nextPin = !row.is_pinned;
    if (!supabaseReady || usingDemo) {
      setRows((prev) =>
        prev.map((r) => (r.id === row.id ? { ...r, is_pinned: nextPin } : r))
      );
      showToast(nextPin ? "Thread di-pin (Demo)" : "Pin dilepas (Demo)");
      return;
    }
    setBusyId(row.id);
    setErrorMsg(null);
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("community_posts")
        .update({ is_pinned: nextPin })
        .eq("id", row.id);
      if (error) {
        throw new Error(
          error.message.toLowerCase().includes("is_pinned")
            ? "Jalankan migration 20261223_community_feed_pin.sql di Supabase SQL Editor dulu."
            : error.message
        );
      }
      showToast(nextPin ? "Thread di-pin" : "Pin dilepas");
      await loadRows();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Gagal mengubah pin.");
    } finally {
      setBusyId(null);
    }
  };

  const hardDelete = async (id: string) => {
    if (!confirm("Hapus permanen postingan & semua balasannya?")) return;
    if (!supabaseReady || usingDemo) {
      setRows((prev) => prev.filter((r) => r.id !== id && r.parent_id !== id));
      showToast("Postingan dihapus permanen (Demo)");
      return;
    }
    setBusyId(id);
    setErrorMsg(null);
    try {
      const result = await deleteStorageRecord("community_posts", id);
      showToast(result.warning || "Postingan dihapus permanen");
      await loadRows();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Gagal menghapus postingan."
      );
    } finally {
      setBusyId(null);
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
                {usingDemo ? "Demo Data" : "Supabase Live"}
              </span>
              {!isAdmin && (
                <span className="px-2 py-0.5 rounded-sm bg-amber-500/15 border border-amber-500/40 text-[10px] font-semibold uppercase text-amber-400">
                  Admin Only
                </span>
              )}
            </div>
            <h1 className="font-headline text-headline-lg-mobile lg:text-headline-lg uppercase text-on-surface">
              COMMUNITY FEED MODERATION
            </h1>
            <p className="text-sm text-on-surface-muted">
              Kelola postingan &amp; balasan komunitas: pasang flag warning,
              sembunyikan (soft remove), pulihkan, atau hapus permanen.
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Link
              href="/community"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded border border-outline-strong hover:border-secondary text-xs font-semibold uppercase tracking-wider text-on-surface"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              Lihat Feed
            </Link>
            <button
              type="button"
              onClick={loadRows}
              className="inline-flex items-center justify-center w-9 h-9 rounded border border-outline bg-surface-container hover:border-outline-strong text-on-surface-muted hover:text-on-surface cursor-pointer"
              aria-label="Refresh moderation list"
            >
              <RefreshCw className={cn("w-4 h-4", loading && "animate-spin")} />
            </button>
          </div>
        </div>

        {/* Tab Switcher */}
        <div className="flex flex-wrap items-center gap-2 border-b border-outline pb-4">
          <button
            type="button"
            onClick={() => setActiveTab("posts")}
            className={cn(
              "inline-flex items-center gap-1.5 px-4 py-2 rounded text-xs font-semibold uppercase tracking-wider cursor-pointer transition-colors",
              activeTab === "posts"
                ? "bg-primary text-on-primary"
                : "bg-surface-container border border-outline text-on-surface-muted hover:text-on-surface"
            )}
          >
            <MessageSquare className="w-3.5 h-3.5" />
            Moderasi Postingan ({counts.all})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("filter")}
            className={cn(
              "inline-flex items-center gap-1.5 px-4 py-2 rounded text-xs font-semibold uppercase tracking-wider cursor-pointer transition-colors",
              activeTab === "filter"
                ? "bg-primary text-on-primary"
                : "bg-surface-container border border-outline text-on-surface-muted hover:text-on-surface"
            )}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            Filter Kata &amp; Anti-SARA
          </button>
        </div>

        {activeTab === "filter" ? (
          <CommunityWordFilter />
        ) : (
        <>
        {/* KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {[
            { label: "Total Posts", value: counts.all, status: "all" as const },
            { label: "Active", value: counts.active, status: "active" as const },
            { label: "Flag Warning", value: counts.warning, status: "warning" as const },
            { label: "Removed", value: counts.removed, status: "removed" as const },
          ].map((k) => (
            <button
              key={k.label}
              type="button"
              onClick={() => setFilterStatus(k.status)}
              className={cn(
                "p-4 rounded-lg bg-surface-container border text-left transition-colors cursor-pointer",
                filterStatus === k.status
                  ? "border-primary"
                  : "border-outline hover:border-outline-strong"
              )}
            >
              <span className="text-[11px] font-semibold uppercase tracking-wider text-on-surface-muted">
                {k.label}
              </span>
              <div className="font-headline text-3xl text-on-surface tabular-nums mt-1">
                {k.value}
              </div>
            </button>
          ))}
        </div>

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

        {/* Search */}
        <div className="relative">
          <Search className="w-4 h-4 text-on-surface-muted absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari isi postingan, @callsign, atau catatan moderasi..."
            className="w-full rounded bg-surface-container border border-outline focus:border-secondary focus:ring-0 text-sm text-on-surface pl-9 pr-3 py-2.5"
          />
        </div>

        {/* List */}
        {loading ? (
          <div className="py-12 flex items-center justify-center gap-2 text-sm text-on-surface-muted">
            <Loader2 className="w-4 h-4 animate-spin" />
            Memuat daftar postingan...
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-12 text-center rounded-lg bg-surface-container border border-outline text-sm text-on-surface-muted">
            Tidak ada postingan sesuai filter.
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {filtered
              .slice(
                (Math.min(currentPage, Math.max(1, Math.ceil(filtered.length / pageSize))) - 1) *
                  pageSize,
                Math.min(currentPage, Math.max(1, Math.ceil(filtered.length / pageSize))) *
                  pageSize
              )
              .map((row) => (
              <div
                key={row.id}
                className={cn(
                  "p-4 rounded-lg bg-surface-container border flex flex-col gap-3",
                  row.moderation_status === "warning"
                    ? "border-amber-500/60"
                    : row.moderation_status === "removed"
                    ? "border-primary/60"
                    : "border-outline"
                )}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <MessageSquare className="w-4 h-4 text-on-surface-muted shrink-0" />
                    <Link
                      href={`/pilots/${row.author.callsign}`}
                      className="text-sm font-semibold text-on-surface hover:text-primary"
                    >
                      @{row.author.callsign}
                    </Link>
                    <span className="text-xs text-on-surface-muted">
                      {formatRelativeTime(row.created_at)}
                    </span>
                    <span className="px-1.5 py-0.5 rounded-sm bg-surface-deep border border-outline text-[10px] font-semibold uppercase text-on-surface-muted">
                      {row.parent_id ? "Reply" : `#${COMMUNITY_TAG_LABELS[row.tag] || row.tag}`}
                    </span>
                  </div>

                  <span
                    className={cn(
                      "inline-flex items-center gap-1 px-2 py-0.5 rounded-sm text-[11px] font-semibold uppercase",
                      row.moderation_status === "warning"
                        ? "bg-amber-500/15 border border-amber-500/50 text-amber-400"
                        : row.moderation_status === "removed"
                        ? "bg-primary/15 border border-primary/50 text-primary"
                        : "bg-emerald-500/15 border border-emerald-500/40 text-emerald-400"
                    )}
                  >
                    {row.moderation_status === "warning" && (
                      <AlertTriangle className="w-3 h-3" />
                    )}
                    {row.moderation_status === "removed" && (
                      <EyeOff className="w-3 h-3" />
                    )}
                    {MODERATION_STATUS_LABELS[row.moderation_status]}
                  </span>
                </div>

                <p className="text-sm text-on-surface whitespace-pre-wrap break-words">
                  {row.content}
                </p>

                {row.images.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {row.images.map((src, idx) => (
                      <div
                        key={`${row.id}-adm-img-${idx}`}
                        className="relative w-20 h-20 rounded overflow-hidden border border-outline bg-surface-deep"
                      >
                        <Image
                          src={src}
                          alt={`Lampiran ${idx + 1}`}
                          fill
                          sizes="80px"
                          unoptimized={src.startsWith("http")}
                          className="object-cover"
                        />
                      </div>
                    ))}
                  </div>
                )}

                <div className="flex flex-col md:flex-row gap-2 md:items-center pt-1 border-t border-outline">
                  <input
                    type="text"
                    value={notes[row.id] ?? row.moderation_note ?? ""}
                    onChange={(e) =>
                      setNotes((prev) => ({ ...prev, [row.id]: e.target.value }))
                    }
                    placeholder="Alasan warning / remove (tampil untuk penulis & admin)..."
                    className="flex-1 rounded bg-surface-deep border border-outline focus:border-secondary focus:ring-0 text-xs text-on-surface px-3 py-2"
                  />

                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    {!row.parent_id && (
                      <button
                        type="button"
                        disabled={busyId === row.id}
                        onClick={() => togglePin(row)}
                        className={cn(
                          "inline-flex items-center gap-1 px-2.5 py-1.5 rounded border text-[11px] font-semibold uppercase cursor-pointer",
                          row.is_pinned
                            ? "border-secondary bg-secondary/15 text-secondary"
                            : "border-outline-strong text-on-surface-muted hover:text-on-surface hover:border-secondary"
                        )}
                      >
                        <Pin className={cn("w-3 h-3", row.is_pinned && "fill-current")} />
                        {row.is_pinned ? "Unpin" : "Pin"}
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={busyId === row.id}
                      onClick={() => updateModeration(row.id, "warning")}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-amber-500/50 text-amber-400 hover:bg-amber-500/15 text-[11px] font-semibold uppercase cursor-pointer"
                    >
                      <Flag className="w-3 h-3" />
                      Warn
                    </button>
                    <button
                      type="button"
                      disabled={busyId === row.id}
                      onClick={() => updateModeration(row.id, "removed")}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-primary/50 text-primary hover:bg-primary/15 text-[11px] font-semibold uppercase cursor-pointer"
                    >
                      <EyeOff className="w-3 h-3" />
                      Remove
                    </button>
                    {row.moderation_status !== "active" && (
                      <button
                        type="button"
                        disabled={busyId === row.id}
                        onClick={() => updateModeration(row.id, "active")}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-emerald-500/50 text-emerald-400 hover:bg-emerald-500/15 text-[11px] font-semibold uppercase cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" />
                        Restore
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={busyId === row.id}
                      onClick={() => hardDelete(row.id)}
                      title="Hapus permanen"
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-outline-strong hover:border-primary text-on-surface-muted hover:text-primary text-[11px] font-semibold uppercase cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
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
        </>
        )}
      </AdminShell>
      <Footer />
    </div>
  );
}

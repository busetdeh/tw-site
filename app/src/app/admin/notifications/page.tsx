"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Bell,
  CheckCircle2,
  Clock,
  Loader2,
  Mail,
  MessageCircle,
  Plus,
  RefreshCw,
  RotateCw,
  Search,
  Trash2,
  XCircle,
} from "lucide-react";
import { useAuth } from "@/components/auth/auth-context";
import { AdminShell } from "@/components/admin/admin-sub-nav";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { Pagination } from "@/components/ui/pagination";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { cn } from "@/lib/utils";

interface NotificationLogRow {
  id: string;
  recipient_id: string | null;
  channel: "email" | "whatsapp" | "in_app";
  event_type: string;
  target: string | null;
  title: string;
  body: string;
  status: "queued" | "sent" | "failed";
  created_at: string;
}

const CHANNEL_META: Record<
  NotificationLogRow["channel"],
  { label: string; icon: React.ComponentType<{ className?: string }> }
> = {
  email: { label: "Email", icon: Mail },
  whatsapp: { label: "WhatsApp", icon: MessageCircle },
  in_app: { label: "In-App", icon: Bell },
};

const STATUS_STYLE: Record<NotificationLogRow["status"], string> = {
  sent: "bg-emerald-500/15 border-emerald-500/40 text-emerald-400",
  failed: "bg-primary/15 border-primary/50 text-primary",
  queued: "bg-amber-500/15 border-amber-500/40 text-amber-300",
};

const LOGS_PER_PAGE = 10;

export default function AdminNotificationsPage() {
  const { profile, loading: authLoading } = useAuth();
  const isAdmin = profile?.role === "admin";

  const [logs, setLogs] = useState<NotificationLogRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [usingLiveData, setUsingLiveData] = useState(false);
  const [search, setSearch] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(LOGS_PER_PAGE);
  const [channelFilter, setChannelFilter] = useState<
    "all" | NotificationLogRow["channel"]
  >("all");
  const [statusFilter, setStatusFilter] = useState<
    "all" | NotificationLogRow["status"]
  >("all");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [resendingId, setResendingId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [extraEmails, setExtraEmails] = useState<string[]>([]);
  const [newEmailInput, setNewEmailInput] = useState("");
  const [savingEmails, setSavingEmails] = useState(false);
  const [emailMigrationMissing, setEmailMigrationMissing] = useState(false);

  const fetchExtraEmails = useCallback(async () => {
    if (!isAdmin || !isSupabaseConfigured()) return;
    try {
      const res = await fetch("/api/admin/notification-emails", {
        cache: "no-store",
      });
      const json = (await res.json().catch(() => null)) as {
        emails?: string[];
        migrationMissing?: boolean;
      } | null;
      if (!res.ok) return;
      setExtraEmails(Array.isArray(json?.emails) ? json.emails : []);
      setEmailMigrationMissing(Boolean(json?.migrationMissing));
    } catch {
      // ignore transient error
    }
  }, [isAdmin]);

  const persistExtraEmails = async (nextEmails: string[], successMessage: string) => {
    setSavingEmails(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/admin/notification-emails", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ emails: nextEmails }),
      });
      const json = (await res.json().catch(() => null)) as {
        emails?: string[];
        error?: string;
      } | null;
      if (!res.ok) {
        setErrorMsg(json?.error || "Gagal menyimpan email admin tambahan.");
        return false;
      }
      setExtraEmails(Array.isArray(json?.emails) ? json.emails : nextEmails);
      setEmailMigrationMissing(false);
      showToast(successMessage);
      return true;
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Gagal menghubungi server.");
      return false;
    } finally {
      setSavingEmails(false);
    }
  };

  const handleAddAdminEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newEmailInput.trim().toLowerCase();
    if (!cleaned || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleaned)) {
      setErrorMsg("Masukkan alamat email yang valid.");
      return;
    }
    if (extraEmails.includes(cleaned)) {
      setErrorMsg("Email tersebut sudah ada di daftar tambahan.");
      return;
    }
    const ok = await persistExtraEmails(
      [...extraEmails, cleaned],
      `Email admin tambahan ${cleaned} disimpan.`
    );
    if (ok) setNewEmailInput("");
  };

  const handleRemoveAdminEmail = async (target: string) => {
    await persistExtraEmails(
      extraEmails.filter((em) => em !== target),
      `Email admin tambahan ${target} dihapus.`
    );
  };

  const showToast = (msg: string) => {
    setErrorMsg(null);
    setToast(msg);
    setTimeout(() => setToast((prev) => (prev === msg ? null : prev)), 3500);
  };

  const fetchLogs = useCallback(async () => {
    if (!isAdmin || !isSupabaseConfigured()) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("notification_logs")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(100);

      if (error) {
        setUsingLiveData(false);
        setErrorMsg(error.message);
        return;
      }

      setLogs((data ?? []) as NotificationLogRow[]);
      setUsingLiveData(true);
    } finally {
      setLoading(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    fetchLogs();
    fetchExtraEmails();
  }, [fetchLogs, fetchExtraEmails]);

  const handleResend = async (row: NotificationLogRow) => {
    setResendingId(row.id);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/admin/notifications/resend", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: row.id }),
      });
      const json = (await res.json().catch(() => null)) as {
        status?: string;
        error?: string;
      } | null;
      if (!res.ok) {
        setErrorMsg(json?.error || "Gagal mengirim ulang notifikasi.");
        return;
      }
      showToast(
        json?.status === "sent"
          ? `Notifikasi berhasil dikirim ulang ke ${row.target}.`
          : `Pengiriman ulang tercatat dengan status: ${json?.status || "queued"}.`
      );
      fetchLogs();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Gagal menghubungi server."
      );
    } finally {
      setResendingId(null);
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return logs.filter((row) => {
      if (channelFilter !== "all" && row.channel !== channelFilter) return false;
      if (statusFilter !== "all" && row.status !== statusFilter) return false;
      if (
        q &&
        !(row.target || "").toLowerCase().includes(q) &&
        !row.event_type.toLowerCase().includes(q) &&
        !row.title.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [logs, search, channelFilter, statusFilter]);

  const counts = useMemo(
    () => ({
      total: logs.length,
      sent: logs.filter((l) => l.status === "sent").length,
      failed: logs.filter((l) => l.status === "failed").length,
      queued: logs.filter((l) => l.status === "queued").length,
    }),
    [logs]
  );

  return (
    <div className="min-h-screen flex flex-col bg-surface">
      <Navbar />
      <AdminShell>
        {!authLoading && !isAdmin && isSupabaseConfigured() && (
          <div className="rounded-md bg-surface-container border border-primary/60 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-sm text-on-surface">
              Login sebagai <strong>admin</strong> untuk melihat riwayat pengiriman email &amp; WhatsApp.
            </p>
            <Link
              href="/login?next=/admin/notifications"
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
                    usingLiveData ? "bg-emerald-500 animate-pulse" : "bg-primary"
                  )}
                />
                {usingLiveData ? "Supabase Live" : "Admin Only"}
              </span>
              {isAdmin && (
                <button
                  type="button"
                  onClick={fetchLogs}
                  disabled={loading}
                  className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-sm bg-surface-container border border-outline text-[11px] font-semibold uppercase text-on-surface-muted hover:text-on-surface cursor-pointer"
                >
                  <RefreshCw className={cn("w-3 h-3", loading && "animate-spin")} />
                  Refresh
                </button>
              )}
            </div>
            <h1 className="font-headline text-headline-lg-mobile lg:text-headline-lg uppercase text-on-surface">
              NOTIFICATION LOGS
            </h1>
            <p className="text-sm text-on-surface-muted">
              Pantau status pengiriman notifikasi Email (Resend) &amp; WhatsApp (Fonnte), serta kirim ulang jika ada yang gagal.
            </p>
          </div>
        </div>

        {toast && (
          <div className="rounded bg-emerald-500/15 border border-emerald-500/40 px-4 py-2.5 text-sm text-emerald-300">
            {toast}
          </div>
        )}
        {errorMsg && (
          <div className="rounded bg-primary/15 border border-primary/40 px-4 py-2.5 text-sm text-primary">
            {errorMsg}
          </div>
        )}

        {/* Additional Admin Notification Emails */}
        {isAdmin && (
          <section className="rounded-lg bg-surface-container border border-outline p-5 flex flex-col gap-3.5">
            <div className="flex flex-col gap-0.5">
              <h2 className="font-headline text-headline-sm uppercase text-on-surface flex items-center gap-2">
                <Mail className="w-4 h-4 text-primary" />
                Email Admin Tambahan
              </h2>
              <p className="text-xs text-on-surface-muted">
                Tambahkan email admin lain untuk menerima notifikasi order baru, revisi bukti, order selesai, dan reminder payout. Email admin yang sudah diatur di konfigurasi server tetap otomatis digunakan dan tidak ditampilkan di dashboard ini.
              </p>
            </div>

            {emailMigrationMissing && (
              <div className="rounded bg-amber-500/10 border border-amber-500/40 px-3 py-2 text-xs text-amber-300">
                Jalankan migrasi <code className="font-mono">20261228_admin_notification_emails.sql</code> di Supabase untuk mengaktifkan penyimpanan email admin tambahan.
              </div>
            )}

            <form
              onSubmit={handleAddAdminEmail}
              className="flex flex-col sm:flex-row gap-2"
            >
              <input
                type="email"
                required
                value={newEmailInput}
                onChange={(e) => setNewEmailInput(e.target.value)}
                placeholder="contoh: admin2@throttlewarriors.com"
                className="flex-1 rounded bg-surface-deep border border-outline focus:border-secondary focus:ring-0 text-sm text-on-surface px-3 py-2"
              />
              <button
                type="submit"
                disabled={savingEmails}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded bg-primary hover:bg-primary-hover disabled:opacity-60 text-on-primary text-xs font-semibold uppercase tracking-wider cursor-pointer shrink-0"
              >
                {savingEmails ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Plus className="w-3.5 h-3.5" />
                )}
                Tambah Email
              </button>
            </form>

            {extraEmails.length === 0 ? (
              <p className="text-xs text-on-surface-muted italic">
                Belum ada email admin tambahan yang ditambahkan dari dashboard.
              </p>
            ) : (
              <ul className="flex flex-wrap gap-2">
                {extraEmails.map((em) => (
                  <li
                    key={em}
                    className="inline-flex items-center gap-2 px-3 py-1.5 rounded bg-surface-deep border border-outline-strong text-xs text-on-surface"
                  >
                    <span className="font-mono">{em}</span>
                    <button
                      type="button"
                      disabled={savingEmails}
                      onClick={() => handleRemoveAdminEmail(em)}
                      aria-label={`Hapus ${em}`}
                      className="text-on-surface-muted hover:text-primary cursor-pointer disabled:opacity-50"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}

        {/* KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <div className="bg-surface-container border border-outline rounded-lg p-4">
            <p className="font-label text-label-sm uppercase text-on-surface-muted">Total Log</p>
            <p className="font-headline text-headline-lg tabular-nums mt-1">{counts.total}</p>
          </div>
          <div className="bg-surface-container border border-emerald-500/40 rounded-lg p-4">
            <p className="font-label text-label-sm uppercase text-emerald-400 inline-flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5" /> Sent
            </p>
            <p className="font-headline text-headline-lg tabular-nums mt-1 text-emerald-300">
              {counts.sent}
            </p>
          </div>
          <div className="bg-surface-container border border-primary/50 rounded-lg p-4">
            <p className="font-label text-label-sm uppercase text-primary inline-flex items-center gap-1">
              <XCircle className="w-3.5 h-3.5" /> Failed
            </p>
            <p className="font-headline text-headline-lg tabular-nums mt-1 text-primary">
              {counts.failed}
            </p>
          </div>
          <div className="bg-surface-container border border-amber-500/40 rounded-lg p-4">
            <p className="font-label text-label-sm uppercase text-amber-300 inline-flex items-center gap-1">
              <Clock className="w-3.5 h-3.5" /> Queued
            </p>
            <p className="font-headline text-headline-lg tabular-nums mt-1 text-amber-300">
              {counts.queued}
            </p>
          </div>
        </div>

        {/* Filters */}
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-on-surface-muted absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari target email/WA, event, judul..."
              className="w-full rounded bg-surface-container border border-outline focus:border-secondary focus:ring-0 text-sm text-on-surface pl-9 pr-3 py-2"
            />
          </div>
          <select
            value={channelFilter}
            onChange={(e) =>
              setChannelFilter(e.target.value as "all" | NotificationLogRow["channel"])
            }
            className="rounded bg-surface-container border border-outline text-sm text-on-surface px-3 py-2"
          >
            <option value="all">Semua Channel</option>
            <option value="email">Email</option>
            <option value="whatsapp">WhatsApp</option>
            <option value="in_app">In-App</option>
          </select>
          <select
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as "all" | NotificationLogRow["status"])
            }
            className="rounded bg-surface-container border border-outline text-sm text-on-surface px-3 py-2"
          >
            <option value="all">Semua Status</option>
            <option value="sent">Sent</option>
            <option value="failed">Failed</option>
            <option value="queued">Queued</option>
          </select>
        </div>

        {/* Log List */}
        {loading && logs.length === 0 ? (
          <div className="py-12 flex items-center justify-center gap-2 text-sm text-on-surface-muted">
            <Loader2 className="w-4 h-4 animate-spin text-primary" />
            Memuat log notifikasi...
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-md bg-surface-container border border-dashed border-outline p-10 text-center text-sm text-on-surface-muted">
            Belum ada log notifikasi yang cocok dengan filter.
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
              .map((row) => {
              const meta = CHANNEL_META[row.channel] ?? CHANNEL_META.email;
              const ChannelIcon = meta.icon;
              const isExpanded = expandedId === row.id;
              const canResend =
                (row.channel === "email" || row.channel === "whatsapp") &&
                Boolean(row.target) &&
                row.status !== "sent";

              return (
                <div
                  key={row.id}
                  className="rounded-lg bg-surface-container border border-outline p-4 flex flex-col gap-2.5"
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div className="flex flex-col gap-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={cn(
                            "px-2 py-0.5 rounded-sm border text-[10px] font-bold uppercase",
                            STATUS_STYLE[row.status]
                          )}
                        >
                          {row.status}
                        </span>
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-sm bg-surface-deep border border-outline text-[10px] font-semibold uppercase text-on-surface-muted">
                          <ChannelIcon className="w-3 h-3" />
                          {meta.label}
                        </span>
                        <span className="font-mono text-[11px] text-on-surface-muted">
                          {row.event_type}
                        </span>
                        <span className="text-[11px] text-on-surface-muted tabular-nums">
                          {new Date(row.created_at).toLocaleString("id-ID", {
                            day: "2-digit",
                            month: "short",
                            year: "numeric",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedId((prev) => (prev === row.id ? null : row.id))
                        }
                        className="text-left text-sm font-semibold text-on-surface hover:text-primary cursor-pointer"
                      >
                        {row.title}
                      </button>
                      <p className="text-xs text-on-surface-muted truncate">
                        Target: <strong className="text-on-surface">{row.target || "—"}</strong>
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedId((prev) => (prev === row.id ? null : row.id))
                        }
                        className="px-2.5 py-1.5 rounded border border-outline bg-surface-deep hover:border-outline-strong text-[10px] font-semibold uppercase text-on-surface-muted hover:text-on-surface cursor-pointer"
                      >
                        {isExpanded ? "Tutup" : "Isi Pesan"}
                      </button>
                      {canResend && (
                        <button
                          type="button"
                          disabled={resendingId === row.id}
                          onClick={() => handleResend(row)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded bg-primary hover:bg-primary-hover text-on-primary text-[10px] font-semibold uppercase cursor-pointer disabled:opacity-60"
                        >
                          {resendingId === row.id ? (
                            <Loader2 className="w-3 h-3 animate-spin" />
                          ) : (
                            <RotateCw className="w-3 h-3" />
                          )}
                          Kirim Ulang
                        </button>
                      )}
                    </div>
                  </div>

                  {isExpanded && (
                    <pre className="whitespace-pre-wrap break-words rounded bg-surface-deep border border-outline p-3 text-xs text-on-surface-muted font-sans leading-5">
                      {row.body}
                    </pre>
                  )}
                </div>
              );
            })}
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
      </AdminShell>
      <Footer />
    </div>
  );
}

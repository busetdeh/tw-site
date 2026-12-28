"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  BadgeCheck,
  Ban,
  Eye,
  Loader2,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Store,
  Trash2,
  X,
} from "lucide-react";
import { useAuth } from "@/components/auth/auth-context";
import { AdminShell } from "@/components/admin/admin-sub-nav";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { Pagination } from "@/components/ui/pagination";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { cn } from "@/lib/utils";
import type { SellerType, UserRole } from "@/types/database";

type PilotStatus = "active" | "banned" | "deleted";
type StatusFilter = "all" | PilotStatus;
type TypeFilter = "all" | SellerType;

interface PilotRow {
  id: string;
  callsign: string;
  fullName: string;
  city: string;
  specialty: string;
  whatsapp: string;
  role: UserRole;
  sellerType: SellerType;
  storeName: string;
  isSellerVerified: boolean;
  bio: string;
  avatarUrl: string;
  createdAt: string | null;
  status: PilotStatus;
  banReason: string | null;
  bannedAt: string | null;
  deletedAt: string | null;
  isLive?: boolean;
}

interface PilotDbRow {
  id: string;
  callsign: string;
  full_name: string | null;
  city_name: string | null;
  specialty: string | null;
  whatsapp: string | null;
  role: UserRole;
  seller_type?: SellerType | null;
  store_name?: string | null;
  is_seller_verified: boolean;
  bio: string | null;
  avatar_url: string | null;
  created_at: string | null;
  is_banned: boolean | null;
  banned_at: string | null;
  ban_reason: string | null;
  deleted_at: string | null;
}

interface PilotForm {
  callsign: string;
  fullName: string;
  email: string;
  password: string;
  city: string;
  specialty: string;
  whatsapp: string;
  bio: string;
  avatarUrl: string;
  role: UserRole;
  sellerType: SellerType;
  storeName: string;
  isSellerVerified: boolean;
}

const EMPTY_FORM: PilotForm = {
  callsign: "",
  fullName: "",
  email: "",
  password: "",
  city: "",
  specialty: "Freestyle",
  whatsapp: "",
  bio: "",
  avatarUrl: "",
  role: "member",
  sellerType: "pilot",
  storeName: "",
  isSellerVerified: false,
};

const PILOT_COLUMNS =
  "id, callsign, full_name, city_name, specialty, whatsapp, role, seller_type, store_name, is_seller_verified, bio, avatar_url, created_at, is_banned, banned_at, ban_reason, deleted_at";

const DEMO_PILOTS: PilotRow[] = [
  {
    id: "u1",
    callsign: "vortexfpv",
    fullName: "Raka Pratama",
    city: "Jakarta Selatan",
    specialty: "Freestyle",
    whatsapp: "081234567890",
    role: "admin",
    sellerType: "pilot",
    storeName: "",
    isSellerVerified: true,
    bio: "FPV freestyle pilot yang suka bando jam dan build ringan.",
    avatarUrl: "",
    createdAt: "2026-01-03T08:00:00.000Z",
    status: "active",
    banReason: null,
    bannedAt: null,
    deletedAt: null,
    isLive: false,
  },
  {
    id: "u2",
    callsign: "kestrelfpv",
    fullName: "Dimas Arya",
    city: "Bandung",
    specialty: "Racing",
    whatsapp: "081298765432",
    role: "member",
    sellerType: "pilot",
    storeName: "",
    isSellerVerified: true,
    bio: "Race pilot dengan fokus setup 5-inch kelas 6S.",
    avatarUrl: "",
    createdAt: "2026-01-05T08:00:00.000Z",
    status: "active",
    banReason: null,
    bannedAt: null,
    deletedAt: null,
    isLive: false,
  },
  {
    id: "u3",
    callsign: "ryuspeed",
    fullName: "Bima Nugraha",
    city: "Surabaya",
    specialty: "Cinelifter",
    whatsapp: "",
    role: "member",
    sellerType: "pilot",
    storeName: "",
    isSellerVerified: false,
    bio: "Cinelifter dan dokumentasi event FPV.",
    avatarUrl: "",
    createdAt: "2026-01-08T08:00:00.000Z",
    status: "banned",
    banReason: "Spam berulang di community feed.",
    bannedAt: "2026-02-01T08:00:00.000Z",
    deletedAt: null,
    isLive: false,
  },
];

const STATUS_LABELS: Record<PilotStatus, string> = {
  active: "Aktif",
  banned: "Banned",
  deleted: "Dihapus",
};

const STATUS_BADGE_CLASS: Record<PilotStatus, string> = {
  active: "bg-secondary text-on-secondary",
  banned: "bg-surface border border-primary text-primary",
  deleted: "bg-tertiary text-on-surface-muted border border-outline-strong",
};

function mapPilot(row: PilotDbRow): PilotRow {
  return {
    id: row.id,
    callsign: row.callsign,
    fullName: row.full_name || row.callsign,
    city: row.city_name || "",
    specialty: row.specialty || "",
    whatsapp: row.whatsapp || "",
    role: row.role,
    sellerType: row.seller_type === "store" ? "store" : "pilot",
    storeName: row.store_name || "",
    isSellerVerified: Boolean(row.is_seller_verified),
    bio: row.bio || "",
    avatarUrl: row.avatar_url || "",
    createdAt: row.created_at,
    status: row.deleted_at ? "deleted" : row.is_banned ? "banned" : "active",
    banReason: row.ban_reason,
    bannedAt: row.banned_at,
    deletedAt: row.deleted_at,
    isLive: true,
  };
}

function formatDateTime(value: string | null): string {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function isValidCallsign(value: string): boolean {
  return /^[a-z0-9_]{3,24}$/.test(value);
}

async function queryPilots(): Promise<{ rows: PilotRow[]; error: string | null }> {
  if (!isSupabaseConfigured()) return { rows: DEMO_PILOTS, error: null };
  const supabase = createClient();
  const { data, error } = await supabase
    .from("profiles")
    .select(PILOT_COLUMNS)
    .order("created_at", { ascending: false });

  if (error) return { rows: [], error: error.message };
  return {
    rows: ((data ?? []) as unknown as PilotDbRow[]).map(mapPilot),
    error: null,
  };
}

const INPUT_CLASS =
  "w-full rounded bg-surface-deep border border-outline focus:border-secondary focus:ring-0 text-on-surface text-sm px-3 py-2";
const LABEL_CLASS =
  "font-label text-label-sm uppercase text-on-surface-muted";
const PILOTS_PER_PAGE = 10;

export default function AdminPilotsPage() {
  const { user, profile, loading: authLoading } = useAuth();
  const isAdmin = profile?.role === "admin";

  const [pilots, setPilots] = useState<PilotRow[]>(DEMO_PILOTS);
  const [usingLiveData, setUsingLiveData] = useState(false);
  const [loadingPilots, setLoadingPilots] = useState(true);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [typeFilter, setTypeFilter] = useState<TypeFilter>("all");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(PILOTS_PER_PAGE);
  const [toast, setToast] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [detailId, setDetailId] = useState<string | null>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<PilotForm>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const callsignRef = useRef<HTMLInputElement>(null);
  const formRef = useRef<HTMLElement>(null);

  const showToast = (msg: string) => {
    setErrorMsg(null);
    setToast(msg);
    window.setTimeout(() => setToast((prev) => (prev === msg ? null : prev)), 3000);
  };

  const updateForm = (patch: Partial<PilotForm>) => {
    setForm((prev) => ({ ...prev, ...patch }));
  };

  const resetForm = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
  };

  const refreshPilots = useCallback(async () => {
    const { rows, error } = await queryPilots();
    if (error) {
      throw new Error(
        `Gagal memuat data pilot: ${error}. Pastikan migration 20261227_pilot_management.sql sudah dijalankan di Supabase.`
      );
    }
    setPilots(rows);
    setUsingLiveData(true);
  }, []);

  useEffect(() => {
    if (authLoading || !isAdmin || !isSupabaseConfigured()) return;
    let active = true;
    queryPilots().then(({ rows, error }) => {
      if (!active) return;
      setLoadingPilots(false);
      if (error) {
        setUsingLiveData(false);
        setErrorMsg(
          `Gagal memuat data pilot: ${error}. Pastikan migration 20261227_pilot_management.sql sudah dijalankan di Supabase.`
        );
        return;
      }
      setPilots(rows);
      setUsingLiveData(true);
    });
    return () => {
      active = false;
    };
  }, [authLoading, isAdmin]);

  const counts = useMemo(
    () => ({
      all: pilots.length,
      active: pilots.filter((p) => p.status === "active").length,
      banned: pilots.filter((p) => p.status === "banned").length,
      deleted: pilots.filter((p) => p.status === "deleted").length,
    }),
    [pilots]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return pilots.filter((p) => {
      if (statusFilter !== "all" && p.status !== statusFilter) return false;
      if (typeFilter !== "all" && p.sellerType !== typeFilter) return false;
      if (!q) return true;
      return (
        p.callsign.toLowerCase().includes(q) ||
        p.fullName.toLowerCase().includes(q) ||
        p.storeName.toLowerCase().includes(q) ||
        p.city.toLowerCase().includes(q) ||
        p.specialty.toLowerCase().includes(q)
      );
    });
  }, [pilots, query, statusFilter, typeFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedPilots = useMemo(
    () =>
      filtered.slice(
        (safePage - 1) * pageSize,
        safePage * pageSize
      ),
    [filtered, safePage, pageSize]
  );

  const detailPilot = detailId ? pilots.find((p) => p.id === detailId) ?? null : null;

  const openCreateForm = () => {
    resetForm();
    callsignRef.current?.focus();
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const handleEdit = (p: PilotRow) => {
    setEditingId(p.id);
    setForm({
      callsign: p.callsign,
      fullName: p.fullName,
      email: "",
      password: "",
      city: p.city,
      specialty: p.specialty || "Freestyle",
      whatsapp: p.whatsapp,
      bio: p.bio,
      avatarUrl: p.avatarUrl,
      role: p.role,
      sellerType: p.sellerType,
      storeName: p.storeName,
      isSellerVerified: p.isSellerVerified,
    });
    callsignRef.current?.focus();
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const callPilotApi = async (
    init: RequestInit,
    url = "/api/admin/pilots"
  ): Promise<void> => {
    const res = await fetch(url, init);
    const payload = (await res.json().catch(() => ({}))) as { error?: string };
    if (!res.ok) throw new Error(payload.error || "Permintaan gagal.");
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCallsign = form.callsign.trim().replace(/^@/, "").toLowerCase();
    if (!isValidCallsign(cleanCallsign)) {
      setErrorMsg("Callsign harus 3-24 karakter dan hanya boleh berisi huruf, angka, atau underscore.");
      return;
    }
    if (editingId && user && editingId === user.id && form.role !== "admin") {
      setErrorMsg("Tidak bisa menurunkan role akun admin milik sendiri.");
      return;
    }
    if (!editingId) {
      if (!form.email.includes("@")) {
        setErrorMsg("Email login valid wajib diisi.");
        return;
      }
      if (form.password.length < 6) {
        setErrorMsg("Password awal minimal 6 karakter.");
        return;
      }
    }

    const payload = {
      callsign: cleanCallsign,
      fullName: form.fullName.trim(),
      city: form.city.trim(),
      specialty: form.specialty.trim(),
      whatsapp: form.whatsapp.trim(),
      bio: form.bio.trim(),
      avatarUrl: form.avatarUrl.trim(),
      role: form.role,
      sellerType: form.sellerType,
      storeName: form.sellerType === "store" ? form.storeName.trim() : "",
      isSellerVerified: form.isSellerVerified,
    };

    if (!isAdmin || !isSupabaseConfigured()) {
      if (editingId) {
        setPilots((prev) =>
          prev.map((p) =>
            p.id === editingId
              ? {
                  ...p,
                  callsign: cleanCallsign,
                  fullName: payload.fullName || cleanCallsign,
                  city: payload.city,
                  specialty: payload.specialty,
                  whatsapp: payload.whatsapp,
                  bio: payload.bio,
                  avatarUrl: payload.avatarUrl,
                  role: payload.role,
                  sellerType: payload.sellerType,
                  storeName: payload.storeName,
                  isSellerVerified: payload.isSellerVerified,
                }
              : p
          )
        );
        showToast("Pilot diperbarui (Demo)");
      } else {
        setPilots((prev) => [
          {
            id: `demo-${Date.now()}`,
            callsign: cleanCallsign,
            fullName: payload.fullName || cleanCallsign,
            city: payload.city,
            specialty: payload.specialty,
            whatsapp: payload.whatsapp,
            role: payload.role,
            sellerType: payload.sellerType,
            storeName: payload.storeName,
            isSellerVerified: payload.isSellerVerified,
            bio: payload.bio,
            avatarUrl: payload.avatarUrl,
            createdAt: new Date().toISOString(),
            status: "active",
            banReason: null,
            bannedAt: null,
            deletedAt: null,
            isLive: false,
          },
          ...prev,
        ]);
        showToast("Pilot ditambahkan (Demo)");
      }
      resetForm();
      return;
    }

    setSaving(true);
    setErrorMsg(null);
    try {
      if (editingId) {
        await callPilotApi({
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "update", id: editingId, ...payload }),
        });
      } else {
        await callPilotApi({
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ...payload,
            email: form.email.trim(),
            password: form.password,
          }),
        });
      }
      await refreshPilots();
      resetForm();
      showToast(editingId ? "Data pilot diperbarui" : "Pilot baru berhasil dibuat");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Gagal menyimpan pilot.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (p: PilotRow) => {
    if (user && p.id === user.id) {
      setErrorMsg("Tidak bisa menghapus akun admin milik sendiri.");
      return;
    }
    if (
      !window.confirm(
        `Hapus pilot @${p.callsign.toUpperCase()}? Pilot tidak bisa login dan semua thread/balasan komunitasnya akan disembunyikan. Pilot masih bisa dipulihkan dari filter Dihapus.`
      )
    ) {
      return;
    }

    if (!p.isLive || !isAdmin || !isSupabaseConfigured()) {
      setPilots((prev) =>
        prev.map((row) =>
          row.id === p.id ? { ...row, status: "deleted", deletedAt: new Date().toISOString() } : row
        )
      );
      if (editingId === p.id) resetForm();
      showToast("Pilot dihapus — feed komunitas disembunyikan (Demo)");
      return;
    }

    setBusyId(p.id);
    setErrorMsg(null);
    try {
      await callPilotApi(
        {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
        },
        `/api/admin/pilots?id=${encodeURIComponent(p.id)}`
      );
      await refreshPilots();
      if (editingId === p.id) resetForm();
      showToast("Pilot dihapus — feed komunitasnya disembunyikan");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Gagal menghapus pilot.");
    } finally {
      setBusyId(null);
    }
  };

  const handleRestore = async (p: PilotRow) => {
    if (!p.isLive || !isAdmin || !isSupabaseConfigured()) {
      setPilots((prev) =>
        prev.map((row) =>
          row.id === p.id ? { ...row, status: "active", deletedAt: null } : row
        )
      );
      showToast("Pilot dipulihkan (Demo)");
      return;
    }

    setBusyId(p.id);
    setErrorMsg(null);
    try {
      await callPilotApi({
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: p.id, action: "restore" }),
      });
      await refreshPilots();
      showToast("Pilot dipulihkan — profil dan feed kembali aktif");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Gagal memulihkan pilot.");
    } finally {
      setBusyId(null);
    }
  };

  const handleBanToggle = async (p: PilotRow) => {
    if (p.status === "deleted") {
      setErrorMsg("Pilot sedang dihapus. Pulihkan dulu sebelum mengelola ban.");
      return;
    }

    const isCurrentlyBanned = p.status === "banned";

    if (!p.isLive || !isAdmin || !isSupabaseConfigured()) {
      if (!isCurrentlyBanned) {
        const reason = window.prompt(
          `Ban @${p.callsign.toUpperCase()}? Postingan komunitasnya akan disembunyikan.\n\nAlasan (opsional):`,
          ""
        );
        if (reason === null) return;
        setPilots((prev) =>
          prev.map((row) =>
            row.id === p.id
              ? { ...row, status: "banned", banReason: reason || null, bannedAt: new Date().toISOString() }
              : row
          )
        );
        showToast("Pilot dibanned (Demo)");
      } else {
        setPilots((prev) =>
          prev.map((row) =>
            row.id === p.id
              ? { ...row, status: "active", banReason: null, bannedAt: null }
              : row
          )
        );
        showToast("Ban pilot dicabut (Demo)");
      }
      return;
    }

    if (!isCurrentlyBanned) {
      const reason = window.prompt(
        `Ban @${p.callsign.toUpperCase()}? Pilot tidak bisa login dan semua postingan komunitasnya akan disembunyikan.\n\nAlasan (opsional):`,
        ""
      );
      if (reason === null) return;

      setBusyId(p.id);
      setErrorMsg(null);
      try {
        await callPilotApi({
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id: p.id, action: "ban", reason }),
        });
        await refreshPilots();
        showToast("Pilot dibanned — feed komunitasnya disembunyikan");
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : "Gagal membanned pilot.");
      } finally {
        setBusyId(null);
      }
    } else {
      if (!window.confirm(`Cabut ban @${p.callsign.toUpperCase()}? Pilot bisa login kembali.`)) return;

      setBusyId(p.id);
      setErrorMsg(null);
      try {
        await callPilotApi({
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id: p.id, action: "unban" }),
        });
        await refreshPilots();
        showToast("Ban pilot dicabut — feed kembali tampil");
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : "Gagal mencabut ban pilot.");
      } finally {
        setBusyId(null);
      }
    }
  };

  const handleToggleVerified = async (p: PilotRow) => {
    const nextVal = !p.isSellerVerified;

    if (!p.isLive || !isAdmin || !isSupabaseConfigured()) {
      setPilots((prev) =>
        prev.map((row) => (row.id === p.id ? { ...row, isSellerVerified: nextVal } : row))
      );
      showToast(nextVal ? "Seller diverifikasi (Demo)" : "Verifikasi dicabut (Demo)");
      return;
    }

    setBusyId(p.id);
    setErrorMsg(null);
    try {
      await callPilotApi({
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: p.id, action: "update", isSellerVerified: nextVal }),
      });
      await refreshPilots();
      showToast(nextVal ? "Seller diverifikasi" : "Verifikasi dicabut");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Gagal mengubah verifikasi seller.");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-surface">
      <Navbar />
      <AdminShell>
        {!authLoading && !isAdmin && isSupabaseConfigured() && (
          <div className="rounded-md bg-surface-container border border-primary/60 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-sm text-on-surface">
              Mode preview aktif. Login sebagai <strong>admin</strong> untuk mengelola pilot di Supabase.
            </p>
            <Link
              href="/login?next=/admin/pilots"
              className="px-4 py-2 rounded bg-primary hover:bg-primary-hover text-on-primary text-xs font-semibold uppercase tracking-wider shrink-0 w-fit"
            >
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
              PILOT MANAGEMENT
            </h1>
            <p className="font-body text-body-md text-on-surface-muted">
              Tambah, lihat, ubah, banned, atau hapus pilot. Pilot yang dibanned atau dihapus otomatis
              disembunyikan dari community feed dan squadron roster.
            </p>
          </div>
          <button
            type="button"
            onClick={openCreateForm}
            className="inline-flex items-center gap-1.5 px-5 py-2 min-h-[40px] rounded bg-primary hover:bg-primary-hover text-on-primary font-label text-label-md uppercase tracking-wider cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Tambah Pilot
          </button>
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="p-3 rounded bg-surface border border-primary/60 text-xs text-primary"
          >
            {errorMsg}
          </div>
        )}

        {toast && (
          <div
            role="status"
            className="fixed bottom-6 right-6 z-50 px-4 py-2.5 rounded bg-secondary text-on-secondary text-xs font-semibold uppercase tracking-wide shadow-lg"
          >
            {toast}
          </div>
        )}

        {/* Create / Edit form */}
        <section
          ref={formRef}
          className="bg-surface-container border border-outline-strong rounded-lg p-6 flex flex-col gap-4 scroll-mt-24"
        >
          <div className="flex items-center justify-between gap-2 border-b border-outline pb-2">
            <h2 className="font-headline text-headline-sm uppercase text-on-surface">
              {editingId ? "EDIT PILOT" : "TAMBAH PILOT BARU"}
            </h2>
            {editingId && (
              <span className="font-label text-label-sm uppercase text-on-surface-muted">
                Sedang mengedit pilot
              </span>
            )}
          </div>

          <form onSubmit={handleSave} className="grid grid-cols-1 md:grid-cols-6 gap-4 items-end">
            <div className="md:col-span-2 flex flex-col gap-1">
              <label htmlFor="p-type" className={LABEL_CLASS}>
                Tipe Akun / Seller
              </label>
              <select
                id="p-type"
                value={form.sellerType}
                onChange={(e) =>
                  updateForm({ sellerType: e.target.value as SellerType })
                }
                className={INPUT_CLASS}
              >
                <option value="pilot">Pilot (Member)</option>
                <option value="store">Store (Toko Mitra)</option>
              </select>
            </div>

            {form.sellerType === "store" && (
              <div className="md:col-span-4 flex flex-col gap-1">
                <label htmlFor="p-store-name" className={LABEL_CLASS}>
                  Nama Toko
                </label>
                <input
                  id="p-store-name"
                  type="text"
                  required
                  value={form.storeName}
                  onChange={(e) => updateForm({ storeName: e.target.value })}
                  placeholder="cth: Garuda FPV Shop"
                  className={INPUT_CLASS}
                />
              </div>
            )}

            <div className="md:col-span-2 flex flex-col gap-1">
              <label htmlFor="p-callsign" className={LABEL_CLASS}>
                {form.sellerType === "store" ? "Handle / Username Toko" : "Callsign"}
              </label>
              <input
                ref={callsignRef}
                id="p-callsign"
                type="text"
                required
                value={form.callsign}
                onChange={(e) => updateForm({ callsign: e.target.value })}
                placeholder="vortexfpv"
                className={INPUT_CLASS}
              />
            </div>

            <div className="md:col-span-2 flex flex-col gap-1">
              <label htmlFor="p-fullname" className={LABEL_CLASS}>
                Nama Lengkap
              </label>
              <input
                id="p-fullname"
                type="text"
                value={form.fullName}
                onChange={(e) => updateForm({ fullName: e.target.value })}
                placeholder="Raka Pratama"
                className={INPUT_CLASS}
              />
            </div>

            <div className="flex flex-col gap-1">
              <label htmlFor="p-role" className={LABEL_CLASS}>
                Role
              </label>
              <select
                id="p-role"
                value={form.role}
                onChange={(e) => updateForm({ role: e.target.value as UserRole })}
                className={INPUT_CLASS}
              >
                <option value="member">Member</option>
                <option value="admin">Admin</option>
              </select>
            </div>

            <div className="flex flex-col gap-1">
              <label htmlFor="p-spec" className={LABEL_CLASS}>
                Spesialisasi
              </label>
              <input
                id="p-spec"
                type="text"
                list="pilot-specialty-options"
                value={form.specialty}
                onChange={(e) => updateForm({ specialty: e.target.value })}
                placeholder="Freestyle"
                className={INPUT_CLASS}
              />
              <datalist id="pilot-specialty-options">
                <option>Freestyle</option>
                <option>Racing</option>
                <option>Cinelifter</option>
                <option>Whoop / Micro</option>
                <option>Long Range</option>
              </datalist>
            </div>

            {!editingId && (
              <>
                <div className="md:col-span-3 flex flex-col gap-1">
                  <label htmlFor="p-email" className={LABEL_CLASS}>
                    Email Login
                  </label>
                  <input
                    id="p-email"
                    type="email"
                    required
                    value={form.email}
                    onChange={(e) => updateForm({ email: e.target.value })}
                    placeholder="pilot@domain.com"
                    className={INPUT_CLASS}
                  />
                </div>
                <div className="md:col-span-3 flex flex-col gap-1">
                  <label htmlFor="p-pass" className={LABEL_CLASS}>
                    Password Awal (min. 6)
                  </label>
                  <input
                    id="p-pass"
                    type="password"
                    required
                    minLength={6}
                    value={form.password}
                    onChange={(e) => updateForm({ password: e.target.value })}
                    placeholder="Minimal 6 karakter"
                    className={INPUT_CLASS}
                  />
                </div>
              </>
            )}

            <div className="md:col-span-2 flex flex-col gap-1">
              <label htmlFor="p-city" className={LABEL_CLASS}>
                Kota
              </label>
              <input
                id="p-city"
                type="text"
                value={form.city}
                onChange={(e) => updateForm({ city: e.target.value })}
                placeholder="Jakarta Selatan"
                className={INPUT_CLASS}
              />
            </div>

            <div className="md:col-span-2 flex flex-col gap-1">
              <label htmlFor="p-wa" className={LABEL_CLASS}>
                WhatsApp
              </label>
              <input
                id="p-wa"
                type="tel"
                value={form.whatsapp}
                onChange={(e) => updateForm({ whatsapp: e.target.value })}
                placeholder="0812xxxx"
                className={cn(INPUT_CLASS, "tabular-nums")}
              />
            </div>

            <div className="md:col-span-2 flex flex-col gap-1">
              <label htmlFor="p-avatar" className={LABEL_CLASS}>
                Avatar URL
              </label>
              <input
                id="p-avatar"
                type="text"
                value={form.avatarUrl}
                onChange={(e) => updateForm({ avatarUrl: e.target.value })}
                placeholder="https://... atau /images/pilots/..."
                className={INPUT_CLASS}
              />
            </div>

            <div className="md:col-span-6 flex flex-col gap-1">
              <label htmlFor="p-bio" className={LABEL_CLASS}>
                Bio Pilot
              </label>
              <textarea
                id="p-bio"
                rows={2}
                value={form.bio}
                onChange={(e) => updateForm({ bio: e.target.value })}
                placeholder="Ceritakan singkat tentang pilot ini..."
                className={INPUT_CLASS}
              />
            </div>

            <div className="md:col-span-4 flex items-center gap-4">
              <label className="inline-flex items-center gap-2 text-xs text-on-surface cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.isSellerVerified}
                  onChange={(e) => updateForm({ isSellerVerified: e.target.checked })}
                  className="rounded bg-surface-deep border-outline text-primary focus:ring-0"
                />
                <span>Verified Seller Badge</span>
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

        {/* Search, stats, and filters */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="relative w-full lg:w-72">
            <Search className="w-4 h-4 text-on-surface-muted absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setCurrentPage(1);
              }}
              placeholder="Cari callsign, nama, kota..."
              className="w-full rounded bg-surface-container border border-outline text-sm text-on-surface placeholder:text-on-surface-muted pl-9 pr-3 py-2 focus:border-secondary focus:ring-0"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                ["all", "Semua Tipe"],
                ["pilot", "Pilot"],
                ["store", "Store"],
              ] as [TypeFilter, string][]
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => {
                  setTypeFilter(key);
                  setCurrentPage(1);
                }}
                className={cn(
                  "px-3 py-1.5 rounded text-xs font-semibold uppercase tracking-wider cursor-pointer transition-colors",
                  typeFilter === key
                    ? "bg-secondary text-on-secondary"
                    : "bg-surface-container border border-outline text-on-surface-muted hover:text-on-surface"
                )}
              >
                {label}
              </button>
            ))}
            {(
              [
                ["all", "Semua"],
                ["active", "Aktif"],
                ["banned", "Banned"],
                ["deleted", "Dihapus"],
              ] as [StatusFilter, string][]
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => {
                  setStatusFilter(key);
                  setCurrentPage(1);
                }}
                className={cn(
                  "px-3 py-1.5 rounded text-xs font-semibold uppercase tracking-wider cursor-pointer transition-colors",
                  statusFilter === key
                    ? "bg-primary text-on-primary"
                    : "bg-surface-container border border-outline text-on-surface-muted hover:text-on-surface"
                )}
              >
                {label} ({counts[key]})
              </button>
            ))}
          </div>
        </div>

        <p className="text-xs text-on-surface-muted tabular-nums">
          {filtered.length} pilot ditampilkan • {counts.banned} banned • {counts.deleted} dihapus
        </p>

        {/* Pilots table */}
        <div className="bg-surface-container border border-outline rounded-lg overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-outline bg-surface-container-high">
                <th className="px-6 py-4 font-label text-label-sm uppercase text-on-surface-muted">Pilot</th>
                <th className="px-4 py-4 font-label text-label-sm uppercase text-on-surface-muted">Kota &amp; Spesialisasi</th>
                <th className="px-4 py-4 font-label text-label-sm uppercase text-on-surface-muted">Status</th>
                <th className="px-4 py-4 font-label text-label-sm uppercase text-on-surface-muted">Verified Seller</th>
                <th className="px-4 py-4 font-label text-label-sm uppercase text-on-surface-muted">Role</th>
                <th className="px-6 py-4 font-label text-label-sm uppercase text-on-surface-muted text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline">
              {loadingPilots && isAdmin && (
                <tr>
                  <td colSpan={6} className="px-6 py-10 text-center text-sm text-on-surface-muted">
                    <Loader2 className="w-4 h-4 animate-spin inline mr-2" />
                    Memuat data pilot...
                  </td>
                </tr>
              )}
              {!(loadingPilots && isAdmin) && filtered.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-6 py-10 text-center text-sm text-on-surface-muted">
                    Tidak ada pilot yang cocok dengan filter ini.
                  </td>
                </tr>
              )}
              {!(loadingPilots && isAdmin) &&
                paginatedPilots.map((p) => {
                  const isSelf = user?.id === p.id;
                  const busy = busyId === p.id;
                  return (
                    <tr key={p.id} className="hover:bg-surface-container-high/50">
                      <td className="px-6 py-4">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-title text-title-md text-on-surface">
                            {p.sellerType === "store" && p.storeName
                              ? p.storeName
                              : `@${p.callsign.toUpperCase()}`}
                          </span>
                          {p.sellerType === "store" && (
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-sm bg-secondary/20 border border-secondary/50 text-[10px] font-semibold uppercase tracking-wider text-on-surface">
                              <Store className="w-3 h-3" />
                              Store
                            </span>
                          )}
                          {p.isSellerVerified && <BadgeCheck className="w-4 h-4 text-primary" />}
                        </div>
                        <p className="text-xs text-on-surface-muted">
                          @{p.callsign} • {p.fullName}
                          {p.whatsapp ? ` • ${p.whatsapp}` : ""}
                        </p>
                      </td>
                      <td className="px-4 py-4 text-sm text-on-surface-muted">
                        <p>{p.city || "-"} • {p.specialty || "-"}</p>
                        {p.bio && (
                          <p className="text-xs text-on-surface-muted line-clamp-1 max-w-[260px]">
                            {p.bio}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-4">
                        <span
                          className={cn(
                            "px-2.5 py-1 rounded-sm text-xs font-semibold uppercase",
                            STATUS_BADGE_CLASS[p.status]
                          )}
                        >
                          {STATUS_LABELS[p.status]}
                        </span>
                        {p.banReason && p.status === "banned" && (
                          <p className="text-[11px] text-on-surface-muted mt-1 max-w-[180px] line-clamp-2">
                            {p.banReason}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-4">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleToggleVerified(p)}
                          className={cn(
                            "px-2.5 py-1 rounded-sm text-xs font-semibold uppercase cursor-pointer disabled:opacity-50",
                            p.isSellerVerified
                              ? "bg-secondary text-on-secondary"
                              : "bg-tertiary text-on-surface-muted border border-outline-strong"
                          )}
                        >
                          {p.isSellerVerified ? "Verified" : "Unverified"}
                        </button>
                      </td>
                      <td className="px-4 py-4">
                        <span
                          className={cn(
                            "px-2.5 py-1 rounded-sm text-xs font-semibold uppercase",
                            p.role === "admin"
                              ? "bg-primary text-on-primary"
                              : "bg-surface border border-outline text-on-surface-muted"
                          )}
                        >
                          {p.role}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                          <Link
                            href={`/seller/${encodeURIComponent(p.callsign)}`}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-outline-strong hover:border-secondary text-on-surface font-label text-label-sm uppercase transition-colors"
                          >
                            <Store className="w-3.5 h-3.5" />
                            Katalog
                          </Link>
                          <button
                            type="button"
                            onClick={() => setDetailId(p.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-outline-strong hover:border-secondary text-on-surface font-label text-label-sm uppercase transition-colors cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            Detail
                          </button>
                          <button
                            type="button"
                            onClick={() => handleEdit(p)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-outline-strong hover:border-secondary text-on-surface font-label text-label-sm uppercase transition-colors cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                            Edit
                          </button>

                          {p.status !== "deleted" && (
                            <button
                              type="button"
                              disabled={isSelf || busy}
                              title={isSelf ? "Tidak bisa membanned akun sendiri" : undefined}
                              onClick={() => handleBanToggle(p)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-outline-strong hover:border-primary text-on-surface-muted hover:text-on-surface font-label text-label-sm uppercase transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                            >
                              {busy ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : p.status === "banned" ? (
                                <RotateCcw className="w-3.5 h-3.5" />
                              ) : (
                                <Ban className="w-3.5 h-3.5" />
                              )}
                              {p.status === "banned" ? "Cabut Ban" : "Ban"}
                            </button>
                          )}

                          {p.status === "deleted" ? (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleRestore(p)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-outline-strong hover:border-secondary text-on-surface font-label text-label-sm uppercase transition-colors cursor-pointer disabled:opacity-40"
                            >
                              {busy ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <RotateCcw className="w-3.5 h-3.5" />
                              )}
                              Pulihkan
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={isSelf || busy}
                              title={isSelf ? "Tidak bisa menghapus akun sendiri" : undefined}
                              onClick={() => handleDelete(p)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-outline-strong hover:border-primary text-on-surface-muted hover:text-on-surface font-label text-label-sm uppercase transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              Hapus
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
            </tbody>
          </table>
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

      {/* Pilot detail modal */}
      {detailPilot && (
        <div
          className="fixed inset-0 z-50 flex items-start sm:items-center justify-center overflow-y-auto bg-black/70 p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`Detail pilot ${detailPilot.callsign}`}
          onClick={() => setDetailId(null)}
        >
          <div
            className="relative w-full max-w-2xl rounded-lg border border-outline-strong bg-surface-container p-6 my-8 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-outline pb-4">
              <div className="flex flex-col gap-1">
                <span className="font-label text-label-sm uppercase text-on-surface-muted">
                  Detail Pilot
                </span>
                <h2 className="font-headline text-headline-lg-mobile uppercase text-on-surface">
                  @{detailPilot.callsign.toUpperCase()}
                </h2>
                <p className="text-sm text-on-surface-muted">{detailPilot.fullName}</p>
              </div>
              <button
                type="button"
                aria-label="Tutup detail pilot"
                onClick={() => setDetailId(null)}
                className="p-2 rounded border border-outline-strong hover:border-secondary text-on-surface-muted hover:text-on-surface cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2 py-4">
              <span
                className={cn(
                  "px-2.5 py-1 rounded-sm text-xs font-semibold uppercase",
                  STATUS_BADGE_CLASS[detailPilot.status]
                )}
              >
                {STATUS_LABELS[detailPilot.status]}
              </span>
              <span
                className={cn(
                  "px-2.5 py-1 rounded-sm text-xs font-semibold uppercase",
                  detailPilot.role === "admin"
                    ? "bg-primary text-on-primary"
                    : "bg-surface border border-outline text-on-surface-muted"
                )}
              >
                {detailPilot.role}
              </span>
              {detailPilot.isSellerVerified && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-sm bg-secondary text-on-secondary text-xs font-semibold uppercase">
                  <BadgeCheck className="w-3.5 h-3.5" />
                  Verified Seller
                </span>
              )}
            </div>

            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <div className="flex flex-col gap-0.5">
                <dt className="font-label text-label-sm uppercase text-on-surface-muted">Kota</dt>
                <dd className="text-on-surface">{detailPilot.city || "-"}</dd>
              </div>
              <div className="flex flex-col gap-0.5">
                <dt className="font-label text-label-sm uppercase text-on-surface-muted">Spesialisasi</dt>
                <dd className="text-on-surface">{detailPilot.specialty || "-"}</dd>
              </div>
              <div className="flex flex-col gap-0.5">
                <dt className="font-label text-label-sm uppercase text-on-surface-muted">WhatsApp</dt>
                <dd className="text-on-surface tabular-nums">{detailPilot.whatsapp || "-"}</dd>
              </div>
              <div className="flex flex-col gap-0.5">
                <dt className="font-label text-label-sm uppercase text-on-surface-muted">Bergabung</dt>
                <dd className="text-on-surface">{formatDateTime(detailPilot.createdAt)}</dd>
              </div>
              <div className="sm:col-span-2 flex flex-col gap-0.5">
                <dt className="font-label text-label-sm uppercase text-on-surface-muted">Pilot ID</dt>
                <dd className="text-on-surface-muted font-mono text-xs break-all">{detailPilot.id}</dd>
              </div>
            </dl>

            <div className="mt-4 flex flex-col gap-1 border-t border-outline pt-4">
              <span className="font-label text-label-sm uppercase text-on-surface-muted">Bio</span>
              <p className="text-sm text-on-surface whitespace-pre-wrap">
                {detailPilot.bio || "Belum ada bio."}
              </p>
            </div>

            {detailPilot.status === "banned" && (
              <div className="mt-4 rounded border border-primary/60 bg-surface p-3 text-sm">
                <p className="font-label text-label-sm uppercase text-primary">Alasan Ban</p>
                <p className="text-on-surface">{detailPilot.banReason || "Tanpa alasan"}</p>
                <p className="text-xs text-on-surface-muted mt-1">
                  Dibanned {formatDateTime(detailPilot.bannedAt)}
                </p>
              </div>
            )}

            {detailPilot.status === "deleted" && (
              <div className="mt-4 rounded border border-outline-strong bg-surface p-3 text-sm">
                <p className="text-on-surface">
                  Pilot ini dihapus dan seluruh thread/balasan komunitasnya disembunyikan.
                </p>
                <p className="text-xs text-on-surface-muted mt-1">
                  Dihapus {formatDateTime(detailPilot.deletedAt)}
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

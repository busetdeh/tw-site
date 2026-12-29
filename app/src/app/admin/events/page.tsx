"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { Calendar, Loader2, MapPin, Plus, Upload } from "lucide-react";
import { useAuth } from "@/components/auth/auth-context";
import { AdminShell } from "@/components/admin/admin-sub-nav";
import { EventRegistrationFormsManager } from "@/components/admin/event-registration-forms-manager";
import { EventRegistrationsList } from "@/components/admin/event-registrations-list";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { Pagination } from "@/components/ui/pagination";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { deleteStorageRecord, uploadUserImage } from "@/lib/supabase/storage";
import { cn, formatRupiah } from "@/lib/utils";
import type { EventItem } from "@/types/database";

interface AdminEventRow {
  id: string;
  slug: string;
  title: string;
  category: string;
  location: string;
  city: string;
  eventDate: string; // ISO string
  description: string;
  coverImage: string;
  maxParticipants: number | null;
  registrationFee: number;
  isPublished: boolean;
  isLive?: boolean;
}

const DEMO_EVENTS: AdminEventRow[] = [
  {
    id: "evt-1",
    slug: "tw-night-series-round-2",
    title: "TW Night Series Round 2",
    category: "Race",
    location: "PIK 2 Indoor Warehouse",
    city: "Jakarta",
    eventDate: "2026-02-14T18:00:00.000Z",
    description:
      "Balap FPV malam dengan gate LED merah, kategori Spec 5\" & Whoop Open.",
    coverImage: "/images/events/image_1.png",
    maxParticipants: 48,
    registrationFee: 150000,
    isPublished: true,
  },
  {
    id: "evt-2",
    slug: "bandung-weekend-fun-fly",
    title: "Bandung Weekend Fun Fly",
    category: "Fun Fly",
    location: "Lapangan Terbuka Dago Atas",
    city: "Bandung",
    eventDate: "2026-02-22T07:30:00.000Z",
    description: "Kumpul santai, freestyle session, dan test flight bareng skuadron Bandung.",
    coverImage: "/images/events/image_2.png",
    maxParticipants: 60,
    registrationFee: 0,
    isPublished: true,
  },
  {
    id: "evt-3",
    slug: "basecamp-pid-tuning-workshop",
    title: "Basecamp PID Tuning Workshop",
    category: "Workshop",
    location: "TW Basecamp Jaksel",
    city: "Jakarta Selatan",
    eventDate: "2026-03-07T13:00:00.000Z",
    description: "Belajar analisa blackbox dan tuning Betaflight bersama teknisi komunitas.",
    coverImage: "/images/events/image_3.png",
    maxParticipants: 20,
    registrationFee: 50000,
    isPublished: false,
  },
];

function makeSlug(name: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 48);
  return `${base || "event"}-${Math.random().toString(36).slice(2, 6)}`;
}

function toDatetimeLocal(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "2026-02-14T18:00";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function formatEventDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

const EVENTS_PER_PAGE = 10;

export default function AdminEventsPage() {
  const { user, profile, loading: authLoading } = useAuth();
  const isAdmin = profile?.role === "admin";

  const [events, setEvents] = useState<AdminEventRow[]>(DEMO_EVENTS);
  const [adminTab, setAdminTab] = useState<"events" | "forms" | "registrations">("events");
  const [usingLiveData, setUsingLiveData] = useState(false);
  const [filter, setFilter] = useState<"all" | "published" | "draft" | "race" | "funfly">("all");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(EVENTS_PER_PAGE);

  // Form state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("Race");
  const [city, setCity] = useState("Jakarta");
  const [location, setLocation] = useState("");
  const [eventDate, setEventDate] = useState("2026-02-14T18:00");
  const [maxParticipants, setMaxParticipants] = useState("48");
  const [registrationFee, setRegistrationFee] = useState("0");
  const [description, setDescription] = useState("");
  const [isPublished, setIsPublished] = useState(true);
  const [coverFile, setCoverFile] = useState<File | null>(null);

  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [nowMs] = useState(() => Date.now());

  const titleInputRef = useRef<HTMLInputElement>(null);

  const showToast = (msg: string) => {
    setErrorMsg(null);
    setToast(msg);
    setTimeout(() => setToast((prev) => (prev === msg ? null : prev)), 2500);
  };

  const fetchEvents = useCallback(async () => {
    if (!isSupabaseConfigured()) return;
    const supabase = createClient();
    const { data, error } = await supabase
      .from("events")
      .select("*")
      .order("event_date", { ascending: false });

    if (error || !data || data.length === 0) {
      setUsingLiveData(false);
      return;
    }

    setEvents(
      (data as EventItem[]).map((ev) => ({
        id: ev.id,
        slug: ev.slug,
        title: ev.title,
        category: ev.category,
        location: ev.location,
        city: ev.city || "Indonesia",
        eventDate: ev.event_date,
        description: ev.description || "",
        coverImage: ev.cover_image || "/images/events/image_1.png",
        maxParticipants: ev.max_participants,
        registrationFee: ev.registration_fee,
        isPublished: ev.is_published,
        isLive: true,
      }))
    );
    setUsingLiveData(true);
  }, []);

  useEffect(() => {
    if (isAdmin) {
      fetchEvents();
    }
  }, [isAdmin, fetchEvents]);

  const resetForm = () => {
    setEditingId(null);
    setTitle("");
    setCategory("Race");
    setCity("Jakarta");
    setLocation("");
    setEventDate("2026-02-14T18:00");
    setMaxParticipants("48");
    setRegistrationFee("0");
    setDescription("");
    setIsPublished(true);
    setCoverFile(null);
  };

  const handleEdit = (ev: AdminEventRow) => {
    setEditingId(ev.id);
    setTitle(ev.title);
    setCategory(ev.category);
    setCity(ev.city);
    setLocation(ev.location);
    setEventDate(toDatetimeLocal(ev.eventDate));
    setMaxParticipants(ev.maxParticipants ? String(ev.maxParticipants) : "");
    setRegistrationFee(String(ev.registrationFee));
    setDescription(ev.description);
    setIsPublished(ev.isPublished);
    setCoverFile(null);
    titleInputRef.current?.focus();
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    const cleanLocation = location.trim();
    if (!cleanTitle || !cleanLocation) {
      setErrorMsg("Judul event dan lokasi wajib diisi.");
      return;
    }

    const isoDate = new Date(eventDate).toISOString();
    const feeVal = Math.max(0, Number(registrationFee) || 0);
    const maxVal = maxParticipants.trim() ? Math.max(1, Number(maxParticipants) || 1) : null;

    if (!user || !isAdmin || !isSupabaseConfigured()) {
      if (editingId) {
        setEvents((prev) =>
          prev.map((ev) =>
            ev.id === editingId
              ? {
                  ...ev,
                  title: cleanTitle,
                  category,
                  city: city.trim() || "Indonesia",
                  location: cleanLocation,
                  eventDate: isoDate,
                  maxParticipants: maxVal,
                  registrationFee: feeVal,
                  description: description.trim(),
                  isPublished,
                }
              : ev
          )
        );
        showToast("Event Diperbarui (Demo)");
      } else {
        setEvents((prev) => [
          {
            id: `evt-${Date.now()}`,
            slug: makeSlug(cleanTitle),
            title: cleanTitle,
            category,
            city: city.trim() || "Indonesia",
            location: cleanLocation,
            eventDate: isoDate,
            maxParticipants: maxVal,
            registrationFee: feeVal,
            description: description.trim(),
            coverImage: "/images/events/image_1.png",
            isPublished,
          },
          ...prev,
        ]);
        showToast("Event Ditambahkan (Demo)");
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
        const uploaded = await uploadUserImage("gallery", user.id, coverFile);
        coverUrl = uploaded.publicUrl;
      }

      const existing = events.find((ev) => ev.id === editingId);
      if (editingId && existing?.isLive) {
        const payload: Record<string, unknown> = {
          title: cleanTitle,
          category,
          city: city.trim() || null,
          location: cleanLocation,
          event_date: isoDate,
          max_participants: maxVal,
          registration_fee: feeVal,
          description: description.trim() || null,
          is_published: isPublished,
        };
        if (coverUrl) payload.cover_image = coverUrl;

        const { error } = await supabase
          .from("events")
          .update(payload)
          .eq("id", editingId);
        if (error) throw error;
        showToast("Event Diperbarui");
      } else {
        const { error } = await supabase.from("events").insert({
          slug: makeSlug(cleanTitle),
          title: cleanTitle,
          category,
          city: city.trim() || null,
          location: cleanLocation,
          event_date: isoDate,
          max_participants: maxVal,
          registration_fee: feeVal,
          description: description.trim() || null,
          cover_image: coverUrl || "/images/events/image_1.png",
          is_published: isPublished,
        });
        if (error) throw error;
        showToast("Event Ditambahkan");
      }

      resetForm();
      await fetchEvents();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Gagal menyimpan event.");
    } finally {
      setSaving(false);
    }
  };

  const handleTogglePublish = async (ev: AdminEventRow) => {
    const nextState = !ev.isPublished;
    if (!ev.isLive || !isAdmin || !isSupabaseConfigured()) {
      setEvents((prev) =>
        prev.map((item) =>
          item.id === ev.id ? { ...item, isPublished: nextState } : item
        )
      );
      showToast(nextState ? "Event Dipublikasikan (Demo)" : "Event Disimpan ke Draft (Demo)");
      return;
    }

    const supabase = createClient();
    const { error } = await supabase
      .from("events")
      .update({ is_published: nextState })
      .eq("id", ev.id);

    if (error) {
      setErrorMsg(error.message);
      return;
    }
    setEvents((prev) =>
      prev.map((item) =>
        item.id === ev.id ? { ...item, isPublished: nextState } : item
      )
    );
    showToast(nextState ? "Event Dipublikasikan" : "Event Disimpan ke Draft");
  };

  const handleDelete = async (ev: AdminEventRow) => {
    if (!ev.isLive || !isAdmin || !isSupabaseConfigured()) {
      setEvents((prev) => prev.filter((item) => item.id !== ev.id));
      if (editingId === ev.id) resetForm();
      showToast("Event Dihapus (Demo)");
      return;
    }

    try {
      const result = await deleteStorageRecord("events", ev.id);
      setEvents((prev) => prev.filter((item) => item.id !== ev.id));
      if (editingId === ev.id) resetForm();
      showToast(result.warning || "Event Dihapus");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Gagal menghapus event.");
    }
  };

  const filtered = events.filter((ev) => {
    if (filter === "published") return ev.isPublished;
    if (filter === "draft") return !ev.isPublished;
    if (filter === "race") return ev.category.toLowerCase() === "race";
    if (filter === "funfly") return ev.category.toLowerCase() === "fun fly";
    return true;
  });

  const publishedCount = events.filter((e) => e.isPublished).length;
  const draftCount = events.filter((e) => !e.isPublished).length;
  const upcomingCount = events.filter(
    (e) => new Date(e.eventDate).getTime() >= nowMs
  ).length;

  return (
    <div className="min-h-screen flex flex-col bg-surface">
      <Navbar />
      <AdminShell>
          {!authLoading && !isAdmin && isSupabaseConfigured() && (
            <div className="rounded-md bg-surface-container border border-primary/60 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <p className="text-sm text-on-surface">
                Mode preview aktif. Masuk dengan akun ber-role <strong>admin</strong> untuk mengelola jadwal event langsung di Supabase.
              </p>
              <Link
                href="/login?next=/admin/events"
                className="px-4 py-2 rounded bg-primary hover:bg-primary-hover text-on-primary text-xs font-semibold uppercase tracking-wider shrink-0 w-fit"
              >
                Login Admin
              </Link>
            </div>
          )}

          {/* Header */}
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-outline pb-6">
            <div className="flex flex-col gap-1">
              <div className="flex items-center gap-2 mb-1">
                <span className="px-2 py-0.5 rounded-sm bg-surface-container border border-outline text-[11px] font-semibold uppercase tracking-wider text-on-surface-muted">
                  {usingLiveData ? "Supabase Live" : "Demo Data"}
                </span>
              </div>
              <h1 className="font-headline text-headline-lg-mobile lg:text-headline-lg uppercase text-on-surface">
                EVENT MANAGEMENT
              </h1>
              <p className="font-body text-body-md text-on-surface-muted">
                Buat, ubah, publikasikan, atau arsipkan jadwal fun fly, night race, gathering, dan workshop Throttle Warriors.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setAdminTab("events");
                resetForm();
                setTimeout(() => {
                  document
                    .getElementById("event-form-panel")
                    ?.scrollIntoView({ behavior: "smooth", block: "start" });
                  titleInputRef.current?.focus({ preventScroll: true });
                }, 60);
              }}
              className="inline-flex items-center justify-center gap-1.5 px-6 py-2 min-h-[40px] rounded bg-primary hover:bg-primary-hover text-on-primary font-label text-label-md uppercase tracking-wider transition-colors w-fit whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4 shrink-0" />
              <span>Tambah Event Baru</span>
            </button>
          </div>

          {/* KPI Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-surface-container border border-outline rounded-lg p-4 flex flex-col gap-1">
              <span className="font-label text-label-sm uppercase text-on-surface-muted">
                Total Events
              </span>
              <span className="font-headline text-headline-lg text-on-surface tabular-nums">
                {events.length}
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
                Upcoming
              </span>
              <span className="font-headline text-headline-lg text-primary tabular-nums">
                {upcomingCount}
              </span>
            </div>
          </div>

          {/* Admin Tab Switcher: Events vs Registration Forms */}
          <div className="flex flex-wrap gap-2 border-b border-outline pb-4">
            <button
              type="button"
              onClick={() => setAdminTab("events")}
              className={cn(
                "px-4 py-2 rounded font-label text-label-md uppercase tracking-wider cursor-pointer transition-colors",
                adminTab === "events"
                  ? "bg-primary text-on-primary"
                  : "bg-surface-container border border-outline text-on-surface-muted hover:text-on-surface"
              )}
            >
              Jadwal Event ({events.length})
            </button>
            <button
              type="button"
              onClick={() => setAdminTab("forms")}
              className={cn(
                "px-4 py-2 rounded font-label text-label-md uppercase tracking-wider cursor-pointer transition-colors",
                adminTab === "forms"
                  ? "bg-primary text-on-primary"
                  : "bg-surface-container border border-outline text-on-surface-muted hover:text-on-surface"
              )}
            >
              Form Registrasi &amp; Pembayaran
            </button>
            <button
              type="button"
              onClick={() => setAdminTab("registrations")}
              className={cn(
                "px-4 py-2 rounded font-label text-label-md uppercase tracking-wider cursor-pointer transition-colors",
                adminTab === "registrations"
                  ? "bg-primary text-on-primary"
                  : "bg-surface-container border border-outline text-on-surface-muted hover:text-on-surface"
              )}
            >
              Daftar Pendaftar
            </button>
          </div>

          {adminTab === "forms" ? (
            <EventRegistrationFormsManager
              events={events.map((ev) => ({
                id: ev.id,
                title: ev.title,
                isLive: ev.isLive,
              }))}
              onSynced={fetchEvents}
            />
          ) : adminTab === "registrations" ? (
            <EventRegistrationsList
              events={events.map((ev) => ({
                id: ev.id,
                title: ev.title,
                isLive: ev.isLive,
              }))}
            />
          ) : (
            <>
          {/* Create / Edit Form */}
          <section
            id="event-form-panel"
            aria-label="Form tambah atau edit event"
            className="scroll-mt-24 bg-surface-container border border-outline-strong rounded-lg p-6 flex flex-col gap-4"
          >
            <div className="flex items-center justify-between gap-2 border-b border-outline pb-2">
              <h2 className="font-headline text-headline-sm uppercase text-on-surface">
                {editingId ? "EDIT EVENT" : "TAMBAH EVENT BARU"}
              </h2>
              {toast && (
                <span className="px-2 py-1 rounded-sm bg-secondary text-on-secondary font-label text-label-sm uppercase">
                  {toast}
                </span>
              )}
            </div>

            {errorMsg && (
              <div
                role="alert"
                className="p-3 rounded bg-surface border border-primary/60 text-xs text-primary"
              >
                {errorMsg}
              </div>
            )}

            <form
              onSubmit={handleSave}
              className="grid grid-cols-1 md:grid-cols-6 gap-4 items-end"
            >
              <div className="md:col-span-2 flex flex-col gap-1">
                <label htmlFor="evt-title" className="font-label text-label-sm uppercase text-on-surface-muted">
                  Judul Event
                </label>
                <input
                  ref={titleInputRef}
                  id="evt-title"
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="cth: TW Night Series Round 3"
                  className="rounded bg-surface-deep border border-outline focus:border-secondary focus:ring-0 text-on-surface font-body text-body-sm px-3 py-2"
                />
              </div>

              <div className="flex flex-col gap-1">
                <label htmlFor="evt-cat" className="font-label text-label-sm uppercase text-on-surface-muted">
                  Kategori
                </label>
                <select
                  id="evt-cat"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="rounded bg-surface-deep border border-outline focus:border-secondary focus:ring-0 text-on-surface font-body text-body-sm px-3 py-2"
                >
                  <option value="Race">Race</option>
                  <option value="Fun Fly">Fun Fly</option>
                  <option value="Gathering">Gathering</option>
                  <option value="Workshop">Workshop</option>
                </select>
              </div>

              <div className="flex flex-col gap-1">
                <label htmlFor="evt-city" className="font-label text-label-sm uppercase text-on-surface-muted">
                  Kota
                </label>
                <input
                  id="evt-city"
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="Jakarta"
                  className="rounded bg-surface-deep border border-outline focus:border-secondary focus:ring-0 text-on-surface font-body text-body-sm px-3 py-2"
                />
              </div>

              <div className="md:col-span-2 flex flex-col gap-1">
                <label htmlFor="evt-loc" className="font-label text-label-sm uppercase text-on-surface-muted">
                  Lokasi / Venue
                </label>
                <input
                  id="evt-loc"
                  type="text"
                  required
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="PIK 2 Indoor Warehouse"
                  className="rounded bg-surface-deep border border-outline focus:border-secondary focus:ring-0 text-on-surface font-body text-body-sm px-3 py-2"
                />
              </div>

              <div className="md:col-span-2 flex flex-col gap-1">
                <label htmlFor="evt-date" className="font-label text-label-sm uppercase text-on-surface-muted">
                  Tanggal &amp; Waktu
                </label>
                <input
                  id="evt-date"
                  type="datetime-local"
                  required
                  value={eventDate}
                  onChange={(e) => setEventDate(e.target.value)}
                  className="rounded bg-surface-deep border border-outline focus:border-secondary focus:ring-0 text-on-surface font-body text-body-sm px-3 py-2 tabular-nums"
                />
              </div>

              <div className="flex flex-col gap-1">
                <label htmlFor="evt-max" className="font-label text-label-sm uppercase text-on-surface-muted">
                  Kuota Pilot
                </label>
                <input
                  id="evt-max"
                  type="number"
                  min={1}
                  value={maxParticipants}
                  onChange={(e) => setMaxParticipants(e.target.value)}
                  placeholder="48"
                  className="rounded bg-surface-deep border border-outline focus:border-secondary focus:ring-0 text-on-surface font-body text-body-sm px-3 py-2 tabular-nums"
                />
              </div>

              <div className="flex flex-col gap-1">
                <label htmlFor="evt-fee" className="font-label text-label-sm uppercase text-on-surface-muted">
                  Biaya Daftar (Rp)
                </label>
                <input
                  id="evt-fee"
                  type="number"
                  min={0}
                  value={registrationFee}
                  onChange={(e) => setRegistrationFee(e.target.value)}
                  placeholder="0 = Gratis"
                  className="rounded bg-surface-deep border border-outline focus:border-secondary focus:ring-0 text-on-surface font-body text-body-sm px-3 py-2 tabular-nums"
                />
              </div>

              <div className="md:col-span-2 flex items-center gap-1.5">
                <button
                  type="submit"
                  disabled={saving}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2 min-h-[38px] rounded bg-primary hover:bg-primary-hover disabled:opacity-60 text-on-primary font-label text-label-md uppercase tracking-wider transition-colors cursor-pointer"
                >
                  {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  Simpan Event
                </button>
                <button
                  type="button"
                  onClick={resetForm}
                  className="px-3 py-2 min-h-[38px] rounded border border-outline-strong hover:border-secondary text-on-surface-muted hover:text-on-surface font-label text-label-sm uppercase transition-colors cursor-pointer"
                >
                  Reset
                </button>
              </div>

              <div className="md:col-span-4 flex flex-col gap-1">
                <label htmlFor="evt-desc" className="font-label text-label-sm uppercase text-on-surface-muted">
                  Deskripsi Singkat
                </label>
                <textarea
                  id="evt-desc"
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Detail kelas lomba, aturan baterai, atau agenda acara..."
                  className="rounded bg-surface-deep border border-outline focus:border-secondary focus:ring-0 text-on-surface font-body text-body-sm px-3 py-2"
                />
              </div>

              <div className="md:col-span-2 flex flex-col gap-2">
                <label className="inline-flex items-center gap-2 text-xs text-on-surface cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isPublished}
                    onChange={(e) => setIsPublished(e.target.checked)}
                    className="rounded bg-surface-deep border-outline text-primary focus:ring-0"
                  />
                  <span>Publish langsung ke publik</span>
                </label>
                {isAdmin && (
                  <div className="flex flex-col gap-1">
                    <label className="inline-flex items-center gap-2 px-3 py-1.5 rounded border border-outline-strong bg-surface-deep hover:border-secondary text-xs text-on-surface cursor-pointer w-fit">
                      <Upload className="w-3.5 h-3.5" />
                      <span>{coverFile ? coverFile.name : "Upload Cover (WebP)"}</span>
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
                  { id: "race", label: "Race" },
                  { id: "funfly", label: "Fun Fly" },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={filter === tab.id}
                  onClick={() => setFilter(tab.id)}
                  className={cn(
                    "px-4 py-1.5 rounded-sm font-label text-label-md uppercase tracking-wider transition-colors cursor-pointer",
                    filter === tab.id
                      ? "bg-primary text-on-primary"
                      : "bg-surface-container border border-outline hover:border-outline-strong text-on-surface-muted"
                  )}
                >
                  {tab.label}
                </button>
              ))}
            </div>
            <span className="font-body text-body-sm text-on-surface-muted tabular-nums">
              {filtered.length} event
            </span>
          </div>

          {/* Events Table */}
          <div className="bg-surface-container border border-outline rounded-lg overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-outline bg-surface-container-high">
                  <th className="px-6 py-4 font-label text-label-sm uppercase tracking-wider text-on-surface-muted">
                    Event
                  </th>
                  <th className="px-4 py-4 font-label text-label-sm uppercase tracking-wider text-on-surface-muted">
                    Jadwal &amp; Lokasi
                  </th>
                  <th className="px-4 py-4 font-label text-label-sm uppercase tracking-wider text-on-surface-muted">
                    Biaya / Kuota
                  </th>
                  <th className="px-4 py-4 font-label text-label-sm uppercase tracking-wider text-on-surface-muted">
                    Status
                  </th>
                  <th className="px-6 py-4 font-label text-label-sm uppercase tracking-wider text-on-surface-muted text-right">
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
                  .map((ev) => (
                  <tr
                    key={ev.id}
                    className="hover:bg-surface-container-high/50 transition-colors"
                  >
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-4">
                        <div className="relative w-16 h-11 rounded overflow-hidden border border-outline bg-surface-deep shrink-0">
                          <Image
                            src={ev.coverImage}
                            alt={ev.title}
                            fill
                            sizes="64px"
                            unoptimized={ev.coverImage.startsWith("http")}
                            className="object-cover"
                          />
                        </div>
                        <div className="flex flex-col">
                          <span className="font-title text-title-md text-on-surface">
                            {ev.title}
                          </span>
                          <span className="font-body text-body-sm text-on-surface-muted uppercase text-[11px]">
                            {ev.category}
                          </span>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-4 text-body-sm text-on-surface-muted">
                      <div className="flex flex-col gap-0.5">
                        <span className="inline-flex items-center gap-1.5 text-on-surface tabular-nums">
                          <Calendar className="w-3.5 h-3.5 text-primary" />
                          {formatEventDate(ev.eventDate)}
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <MapPin className="w-3.5 h-3.5" />
                          {ev.location}, {ev.city}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-4 text-body-sm tabular-nums whitespace-nowrap">
                      <div className="flex flex-col">
                        <span className="text-on-surface font-medium">
                          {ev.registrationFee > 0
                            ? formatRupiah(ev.registrationFee)
                            : "Gratis"}
                        </span>
                        <span className="text-on-surface-muted">
                          {ev.maxParticipants ? `Maks. ${ev.maxParticipants} pilot` : "Open"}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-4">
                      <button
                        type="button"
                        onClick={() => handleTogglePublish(ev)}
                        className={cn(
                          "px-2 py-1 rounded-sm font-label text-label-sm uppercase cursor-pointer whitespace-nowrap",
                          ev.isPublished
                            ? "bg-secondary text-on-secondary"
                            : "bg-tertiary text-on-tertiary border border-outline-strong"
                        )}
                      >
                        {ev.isPublished ? "Published" : "Draft"}
                      </button>
                    </td>
                    <td className="px-6 py-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleEdit(ev)}
                          className="px-3 py-1.5 rounded border border-outline-strong hover:border-secondary text-on-surface font-label text-label-sm uppercase transition-colors cursor-pointer"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(ev)}
                          className="px-3 py-1.5 rounded border border-outline-strong hover:border-primary text-on-surface-muted hover:text-on-surface font-label text-label-sm uppercase transition-colors cursor-pointer"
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
            </>
          )}
      </AdminShell>

      <Footer />
    </div>
  );
}

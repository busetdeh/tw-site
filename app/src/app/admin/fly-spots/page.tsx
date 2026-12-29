"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { ExternalLink, Loader2, MapPin, Plus, Upload } from "lucide-react";
import { useAuth } from "@/components/auth/auth-context";
import { AdminShell } from "@/components/admin/admin-sub-nav";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { Pagination } from "@/components/ui/pagination";
import { FLY_SPOTS } from "@/data/mock-data";
import { extractGoogleMapEmbedUrl, resolveFlySpotMapEmbed } from "@/lib/maps";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { deleteStorageRecord, uploadUserImage } from "@/lib/supabase/storage";
import { cn } from "@/lib/utils";
import type { FlySpot } from "@/types/database";

interface AdminSpotRow {
  id: string;
  slug: string;
  name: string;
  city: string;
  spotType: string;
  difficulty: string;
  accessType: string;
  bestTime: string;
  coordinates: string;
  mapEmbedUrl: string;
  description: string;
  safetyNotes: string;
  coverImage: string;
  isPublished: boolean;
  isLive?: boolean;
}

const DEMO_SPOTS: AdminSpotRow[] = FLY_SPOTS.map((s) => ({
  id: s.id,
  slug: s.id,
  name: s.name,
  city: s.city,
  spotType: s.type,
  difficulty: s.difficulty,
  accessType: s.access,
  bestTime: s.bestTime,
  coordinates: "",
  mapEmbedUrl: "",
  description: s.description,
  safetyNotes: "Gunakan failsafe aktif dan hindari kerumunan.",
  coverImage: s.image,
  isPublished: true,
}));

function makeSlug(name: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 48);
  return `${base || "spot"}-${Math.random().toString(36).slice(2, 6)}`;
}

const SPOTS_PER_PAGE = 10;

export default function AdminFlySpotsPage() {
  const { user, profile, loading: authLoading } = useAuth();
  const isAdmin = profile?.role === "admin";

  const [spots, setSpots] = useState<AdminSpotRow[]>(DEMO_SPOTS);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(SPOTS_PER_PAGE);
  const [usingLiveData, setUsingLiveData] = useState(false);

  // Form state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [city, setCity] = useState("Jakarta");
  const [spotType, setSpotType] = useState("Indoor Arena");
  const [difficulty, setDifficulty] = useState("Intermediate");
  const [accessType, setAccessType] = useState("Public");
  const [bestTime, setBestTime] = useState("07:00–10:00 WIB");
  const [coordinates, setCoordinates] = useState("");
  const [mapEmbedUrl, setMapEmbedUrl] = useState("");
  const [description, setDescription] = useState("");
  const [safetyNotes, setSafetyNotes] = useState("");
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [isPublished, setIsPublished] = useState(true);

  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const nameRef = useRef<HTMLInputElement>(null);

  const showToast = (msg: string) => {
    setErrorMsg(null);
    setToast(msg);
    setTimeout(() => setToast((prev) => (prev === msg ? null : prev)), 2500);
  };

  const fetchSpots = useCallback(async () => {
    if (!isSupabaseConfigured()) return;
    const supabase = createClient();
    const { data, error } = await supabase
      .from("fly_spots")
      .select("*")
      .order("created_at", { ascending: false });

    if (error || !data || data.length === 0) {
      setUsingLiveData(false);
      return;
    }

    setSpots(
      (data as FlySpot[]).map((s) => ({
        id: s.id,
        slug: s.slug,
        name: s.name,
        city: s.city,
        spotType: s.spot_type || "Open Field",
        difficulty: s.difficulty || "Intermediate",
        accessType: s.access_type || "Public",
        bestTime: s.best_time || "",
        coordinates: s.coordinates || "",
        mapEmbedUrl: s.map_embed_url || "",
        description: s.description || "",
        safetyNotes: s.safety_notes || "",
        coverImage: s.cover_image || "/images/spots/image_1.png",
        isPublished: s.is_published,
        isLive: true,
      }))
    );
    setUsingLiveData(true);
  }, []);

  useEffect(() => {
    if (isAdmin) {
      fetchSpots();
    }
  }, [isAdmin, fetchSpots]);

  const resetForm = () => {
    setEditingId(null);
    setName("");
    setCity("Jakarta");
    setSpotType("Indoor Arena");
    setDifficulty("Intermediate");
    setAccessType("Public");
    setBestTime("07:00–10:00 WIB");
    setCoordinates("");
    setMapEmbedUrl("");
    setDescription("");
    setSafetyNotes("");
    setCoverFile(null);
    setIsPublished(true);
  };

  const focusForm = () => {
    setTimeout(() => {
      document
        .getElementById("spot-form-panel")
        ?.scrollIntoView({ behavior: "smooth", block: "start" });
      nameRef.current?.focus({ preventScroll: true });
    }, 60);
  };

  const handleEdit = (spot: AdminSpotRow) => {
    setEditingId(spot.id);
    setName(spot.name);
    setCity(spot.city);
    setSpotType(spot.spotType);
    setDifficulty(spot.difficulty);
    setAccessType(spot.accessType);
    setBestTime(spot.bestTime);
    setCoordinates(spot.coordinates);
    setMapEmbedUrl(spot.mapEmbedUrl);
    setDescription(spot.description);
    setSafetyNotes(spot.safetyNotes);
    setCoverFile(null);
    setIsPublished(spot.isPublished);
    focusForm();
  };

  const previewMapUrl =
    mapEmbedUrl.trim() || coordinates.trim() || name.trim()
      ? resolveFlySpotMapEmbed({
          mapEmbedUrl,
          coordinates,
          name: name || "Jakarta",
          city,
        })
      : null;

  const isInvalidEmbed =
    Boolean(mapEmbedUrl.trim()) && !extractGoogleMapEmbedUrl(mapEmbedUrl);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    if (!cleanName || !city.trim()) {
      setErrorMsg("Nama spot dan kota wajib diisi.");
      return;
    }

    const safeEmbed = mapEmbedUrl.trim()
      ? extractGoogleMapEmbedUrl(mapEmbedUrl)
      : null;
    if (mapEmbedUrl.trim() && !safeEmbed) {
      setErrorMsg(
        "Embed Google Maps tidak valid. Tempel kode <iframe> atau URL https://www.google.com/maps/embed?..."
      );
      return;
    }

    if (!user || !isAdmin || !isSupabaseConfigured()) {
      if (editingId) {
        setSpots((prev) =>
          prev.map((s) =>
            s.id === editingId
              ? {
                  ...s,
                  name: cleanName,
                  city: city.trim(),
                  spotType,
                  difficulty,
                  accessType,
                  bestTime: bestTime.trim(),
                  coordinates: coordinates.trim(),
                  mapEmbedUrl: safeEmbed || "",
                  description: description.trim(),
                  safetyNotes: safetyNotes.trim(),
                  isPublished,
                }
              : s
          )
        );
        showToast("Fly spot diperbarui (Demo)");
      } else {
        setSpots((prev) => [
          {
            id: `spot-${Date.now()}`,
            slug: makeSlug(cleanName),
            name: cleanName,
            city: city.trim(),
            spotType,
            difficulty,
            accessType,
            bestTime: bestTime.trim(),
            coordinates: coordinates.trim(),
            mapEmbedUrl: safeEmbed || "",
            description: description.trim(),
            safetyNotes: safetyNotes.trim(),
            coverImage: "/images/spots/image_1.png",
            isPublished,
          },
          ...prev,
        ]);
        showToast("Fly spot ditambahkan (Demo)");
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

      const existing = spots.find((s) => s.id === editingId);
      if (editingId && existing?.isLive) {
        const payload: Record<string, unknown> = {
          name: cleanName,
          city: city.trim(),
          spot_type: spotType,
          difficulty,
          access_type: accessType,
          best_time: bestTime.trim() || null,
          coordinates: coordinates.trim() || null,
          map_embed_url: safeEmbed,
          description: description.trim() || null,
          safety_notes: safetyNotes.trim() || null,
          is_published: isPublished,
        };
        if (coverUrl) payload.cover_image = coverUrl;

        const { error } = await supabase
          .from("fly_spots")
          .update(payload)
          .eq("id", editingId);
        if (error) throw error;
        showToast("Fly spot diperbarui");
      } else {
        const { error } = await supabase.from("fly_spots").insert({
          slug: makeSlug(cleanName),
          name: cleanName,
          city: city.trim(),
          spot_type: spotType,
          difficulty,
          access_type: accessType,
          best_time: bestTime.trim() || null,
          coordinates: coordinates.trim() || null,
          map_embed_url: safeEmbed,
          description: description.trim() || null,
          safety_notes: safetyNotes.trim() || null,
          cover_image: coverUrl || "/images/spots/image_1.png",
          is_published: isPublished,
        });
        if (error) throw error;
        showToast("Fly spot ditambahkan");
      }

      resetForm();
      await fetchSpots();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Gagal menyimpan fly spot.");
    } finally {
      setSaving(false);
    }
  };

  const handleTogglePublish = async (spot: AdminSpotRow) => {
    const nextVal = !spot.isPublished;
    if (!spot.isLive || !isAdmin || !isSupabaseConfigured()) {
      setSpots((prev) =>
        prev.map((s) => (s.id === spot.id ? { ...s, isPublished: nextVal } : s))
      );
      showToast(nextVal ? "Spot dipublikasikan (Demo)" : "Disimpan ke Draft (Demo)");
      return;
    }

    const supabase = createClient();
    const { error } = await supabase
      .from("fly_spots")
      .update({ is_published: nextVal })
      .eq("id", spot.id);
    if (error) {
      setErrorMsg(error.message);
      return;
    }
    setSpots((prev) =>
      prev.map((s) => (s.id === spot.id ? { ...s, isPublished: nextVal } : s))
    );
    showToast(nextVal ? "Spot dipublikasikan" : "Disimpan ke Draft");
  };

  const handleDelete = async (spot: AdminSpotRow) => {
    if (!window.confirm(`Hapus fly spot "${spot.name}"?`)) return;
    if (!spot.isLive || !isAdmin || !isSupabaseConfigured()) {
      setSpots((prev) => prev.filter((s) => s.id !== spot.id));
      if (editingId === spot.id) resetForm();
      showToast("Fly spot dihapus (Demo)");
      return;
    }

    try {
      const result = await deleteStorageRecord("fly_spots", spot.id);
      setSpots((prev) => prev.filter((s) => s.id !== spot.id));
      if (editingId === spot.id) resetForm();
      showToast(result.warning || "Fly spot dihapus");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Gagal menghapus fly spot.");
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-surface">
      <Navbar />
      <AdminShell>
        {!authLoading && !isAdmin && isSupabaseConfigured() && (
          <div className="rounded-md bg-surface-container border border-primary/60 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-sm text-on-surface">
              Mode preview aktif. Login sebagai <strong>admin</strong> untuk mengelola Fly Spots &amp; embed Google Maps di Supabase.
            </p>
            <Link
              href="/login?next=/admin/fly-spots"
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
              FLY SPOTS &amp; MAPS
            </h1>
            <p className="font-body text-body-md text-on-surface-muted">
              Kelola daftar lokasi terbang FPV beserta catatan keamanan, koordinat, dan embed Google Maps.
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
            <span>Tambah Spot Baru</span>
          </button>
        </div>

        {/* Create / Edit Form */}
        <section
          id="spot-form-panel"
          aria-label="Form tambah atau edit fly spot"
          className="scroll-mt-24 bg-surface-container border border-outline-strong rounded-lg p-6 flex flex-col gap-4"
        >
          <div className="flex items-center justify-between gap-2 border-b border-outline pb-2">
            <h2 className="font-headline text-headline-sm uppercase text-on-surface">
              {editingId ? "EDIT FLY SPOT" : "TAMBAH FLY SPOT BARU"}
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
            <div className="md:col-span-3 flex flex-col gap-1">
              <label htmlFor="spot-name" className="font-label text-label-sm uppercase text-on-surface-muted">
                Nama Spot
              </label>
              <input
                ref={nameRef}
                id="spot-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="cth: PIK 2 Indoor Warehouse"
                className="rounded bg-surface-deep border border-outline focus:border-secondary focus:ring-0 text-on-surface text-sm px-3 py-2"
              />
            </div>

            <div className="md:col-span-3 flex flex-col gap-1">
              <label htmlFor="spot-city" className="font-label text-label-sm uppercase text-on-surface-muted">
                Kota / Wilayah
              </label>
              <input
                id="spot-city"
                type="text"
                required
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="Jakarta / Bandung / Surabaya"
                className="rounded bg-surface-deep border border-outline focus:border-secondary focus:ring-0 text-on-surface text-sm px-3 py-2"
              />
            </div>

            <div className="md:col-span-2 flex flex-col gap-1">
              <label htmlFor="spot-type" className="font-label text-label-sm uppercase text-on-surface-muted">
                Tipe Spot
              </label>
              <select
                id="spot-type"
                value={spotType}
                onChange={(e) => setSpotType(e.target.value)}
                className="rounded bg-surface-deep border border-outline focus:border-secondary focus:ring-0 text-on-surface text-sm px-3 py-2"
              >
                <option>Indoor Arena</option>
                <option>Bando</option>
                <option>Open Field</option>
                <option>Mountain Ridge</option>
              </select>
            </div>

            <div className="md:col-span-2 flex flex-col gap-1">
              <label htmlFor="spot-diff" className="font-label text-label-sm uppercase text-on-surface-muted">
                Tingkat Kesulitan
              </label>
              <select
                id="spot-diff"
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value)}
                className="rounded bg-surface-deep border border-outline focus:border-secondary focus:ring-0 text-on-surface text-sm px-3 py-2"
              >
                <option>Beginner</option>
                <option>Intermediate</option>
                <option>Pro</option>
              </select>
            </div>

            <div className="md:col-span-2 flex flex-col gap-1">
              <label htmlFor="spot-access" className="font-label text-label-sm uppercase text-on-surface-muted">
                Akses
              </label>
              <select
                id="spot-access"
                value={accessType}
                onChange={(e) => setAccessType(e.target.value)}
                className="rounded bg-surface-deep border border-outline focus:border-secondary focus:ring-0 text-on-surface text-sm px-3 py-2"
              >
                <option>Public</option>
                <option>Permit Required</option>
                <option>Basecamp</option>
              </select>
            </div>

            <div className="md:col-span-3 flex flex-col gap-1">
              <label htmlFor="spot-best" className="font-label text-label-sm uppercase text-on-surface-muted">
                Waktu Terbaik
              </label>
              <input
                id="spot-best"
                type="text"
                value={bestTime}
                onChange={(e) => setBestTime(e.target.value)}
                placeholder="07:00–10:00 WIB"
                className="rounded bg-surface-deep border border-outline focus:border-secondary focus:ring-0 text-on-surface text-sm px-3 py-2"
              />
            </div>

            <div className="md:col-span-3 flex flex-col gap-1">
              <label htmlFor="spot-coord" className="font-label text-label-sm uppercase text-on-surface-muted">
                Koordinat (Lat, Lng)
              </label>
              <input
                id="spot-coord"
                type="text"
                value={coordinates}
                onChange={(e) => setCoordinates(e.target.value)}
                placeholder="-6.0485, 106.7012"
                className="rounded bg-surface-deep border border-outline focus:border-secondary focus:ring-0 text-on-surface text-sm px-3 py-2 tabular-nums"
              />
            </div>

            <div className="md:col-span-6 flex flex-col gap-1">
              <label htmlFor="spot-embed" className="font-label text-label-sm uppercase text-on-surface-muted">
                Google Maps Embed (Paste kode &lt;iframe&gt; atau URL embed)
              </label>
              <textarea
                id="spot-embed"
                rows={2}
                value={mapEmbedUrl}
                onChange={(e) => setMapEmbedUrl(e.target.value)}
                placeholder='<iframe src="https://www.google.com/maps/embed?pb=..." ...></iframe>'
                className={cn(
                  "rounded bg-surface-deep border focus:ring-0 text-on-surface text-xs font-mono px-3 py-2",
                  isInvalidEmbed
                    ? "border-primary focus:border-primary"
                    : "border-outline focus:border-secondary"
                )}
              />
              {isInvalidEmbed && (
                <p className="text-[11px] text-primary">
                  Gunakan URL embed resmi dari Google Maps (`https://www.google.com/maps/embed?...`).
                </p>
              )}
            </div>

            {previewMapUrl && !isInvalidEmbed && (
              <div className="md:col-span-6 rounded-md overflow-hidden border border-outline bg-surface-deep">
                <div className="px-3 py-1.5 border-b border-outline flex items-center justify-between text-[11px] text-on-surface-muted uppercase font-semibold">
                  <span>Live Map Preview</span>
                  <span>Google Maps</span>
                </div>
                <iframe
                  title="Preview lokasi fly spot"
                  src={previewMapUrl}
                  className="w-full h-56 border-0"
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                />
              </div>
            )}

            <div className="md:col-span-3 flex flex-col gap-1">
              <label htmlFor="spot-desc" className="font-label text-label-sm uppercase text-on-surface-muted">
                Deskripsi Spot
              </label>
              <textarea
                id="spot-desc"
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Kondisi area, obstacle, colokan listrik, dll..."
                className="rounded bg-surface-deep border border-outline focus:border-secondary focus:ring-0 text-on-surface text-sm px-3 py-2"
              />
            </div>

            <div className="md:col-span-3 flex flex-col gap-1">
              <label htmlFor="spot-safety" className="font-label text-label-sm uppercase text-on-surface-muted">
                Catatan Keamanan
              </label>
              <textarea
                id="spot-safety"
                rows={3}
                value={safetyNotes}
                onChange={(e) => setSafetyNotes(e.target.value)}
                placeholder="Aturan izin, prop guard, zona angin..."
                className="rounded bg-surface-deep border border-outline focus:border-secondary focus:ring-0 text-on-surface text-sm px-3 py-2"
              />
            </div>

            <div className="md:col-span-4 flex flex-wrap items-center gap-4">
              <label className="inline-flex items-center gap-2 text-xs text-on-surface cursor-pointer">
                <input
                  type="checkbox"
                  checked={isPublished}
                  onChange={(e) => setIsPublished(e.target.checked)}
                  className="rounded bg-surface-deep border-outline text-primary focus:ring-0"
                />
                <span>Publish ke direktori publik</span>
              </label>
              {isAdmin && (
                <div className="flex flex-col gap-1">
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-outline-strong bg-surface-deep hover:border-secondary text-xs text-on-surface cursor-pointer w-fit">
                    <Upload className="w-3.5 h-3.5" />
                    <span>{coverFile ? coverFile.name : "Upload Cover WebP"}</span>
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

        {/* Spots Table */}
        <div className="bg-surface-container border border-outline rounded-lg overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-outline bg-surface-container-high">
                <th className="px-6 py-4 font-label text-label-sm uppercase text-on-surface-muted">Spot</th>
                <th className="px-4 py-4 font-label text-label-sm uppercase text-on-surface-muted">Lokasi &amp; Tipe</th>
                <th className="px-4 py-4 font-label text-label-sm uppercase text-on-surface-muted">Map</th>
                <th className="px-4 py-4 font-label text-label-sm uppercase text-on-surface-muted">Status</th>
                <th className="px-6 py-4 font-label text-label-sm uppercase text-on-surface-muted text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline">
              {spots
                .slice(
                  (Math.min(currentPage, Math.max(1, Math.ceil(spots.length / pageSize))) - 1) *
                    pageSize,
                  Math.min(currentPage, Math.max(1, Math.ceil(spots.length / pageSize))) *
                    pageSize
                )
                .map((s) => (
                <tr key={s.id} className="hover:bg-surface-container-high/50">
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-4">
                      <div className="relative w-16 h-11 rounded overflow-hidden border border-outline bg-surface-deep shrink-0">
                        <Image
                          src={s.coverImage}
                          alt={s.name}
                          fill
                          sizes="64px"
                          unoptimized={s.coverImage.startsWith("http")}
                          className="object-cover"
                        />
                      </div>
                      <div className="flex flex-col">
                        <span className="font-title text-title-md text-on-surface">{s.name}</span>
                        <span className="text-xs text-on-surface-muted">{s.difficulty} • {s.accessType}</span>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-4 text-xs text-on-surface-muted">
                    <span className="inline-flex items-center gap-1 text-on-surface">
                      <MapPin className="w-3.5 h-3.5 text-primary" />
                      {s.city}
                    </span>
                    <p className="mt-0.5">{s.spotType}</p>
                  </td>
                  <td className="px-4 py-4 text-xs whitespace-nowrap">
                    <span
                      className={cn(
                        "px-2 py-0.5 rounded-sm font-semibold uppercase",
                        s.mapEmbedUrl || s.coordinates
                          ? "bg-secondary text-on-secondary"
                          : "bg-tertiary text-on-surface-muted border border-outline-strong"
                      )}
                    >
                      {s.mapEmbedUrl ? "Embed" : s.coordinates ? "Koordinat" : "Auto"}
                    </span>
                  </td>
                  <td className="px-4 py-4">
                    <button
                      type="button"
                      onClick={() => handleTogglePublish(s)}
                      className={cn(
                        "px-2 py-1 rounded-sm font-label text-label-sm uppercase cursor-pointer",
                        s.isPublished
                          ? "bg-secondary text-on-secondary"
                          : "bg-tertiary text-on-tertiary border border-outline-strong"
                      )}
                    >
                      {s.isPublished ? "Published" : "Draft"}
                    </button>
                  </td>
                  <td className="px-6 py-4 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1.5">
                      <Link
                        href={`/fly-spots/${s.slug}`}
                        title="Lihat halaman detail & map"
                        className="p-1.5 rounded border border-outline-strong hover:border-secondary text-on-surface-muted hover:text-on-surface"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </Link>
                      <button
                        type="button"
                        onClick={() => handleEdit(s)}
                        className="px-3 py-1.5 rounded border border-outline-strong hover:border-secondary text-on-surface font-label text-label-sm uppercase cursor-pointer"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(s)}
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
            Math.max(1, Math.ceil(spots.length / pageSize))
          )}
          totalItems={spots.length}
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

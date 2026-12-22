"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import { ChevronLeft, ChevronRight, Images, Play, X } from "lucide-react";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { Pagination } from "@/components/ui/pagination";
import { GALLERY_ITEMS } from "@/data/mock-data";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { cn } from "@/lib/utils";
import type { GalleryItem as DbGalleryItem } from "@/types/database";

const CATEGORIES = ["All", "Freestyle", "Racing", "Cinelifter", "Events"] as const;
const ALBUMS_PER_PAGE = 6;

interface AlbumSlide {
  src: string;
  caption: string;
  isVideo?: boolean;
}

interface GalleryAlbum {
  id: string;
  title: string;
  category: string;
  pilot: string;
  location: string;
  cover: string;
  hasReel: boolean;
  slides: AlbumSlide[];
}

const EXTRA_GALLERY_POOL = [
  "/images/gallery/image_1.png",
  "/images/gallery/image_2.png",
  "/images/gallery/image_3.png",
  "/images/gallery/image_4.png",
  "/images/gallery/image_5.png",
  "/images/gallery/image_6.png",
  "/images/gallery/image_7.png",
  "/images/gallery/image_8.png",
  "/images/gallery/image_9.png",
  "/images/events/image_2.png",
  "/images/events/image_3.png",
  "/images/events/image_4.png",
];

function buildDemoAlbums(): GalleryAlbum[] {
  const byCategory = new Map<string, typeof GALLERY_ITEMS>();
  for (const item of GALLERY_ITEMS) {
    const list = byCategory.get(item.category) ?? [];
    list.push(item);
    byCategory.set(item.category, list);
  }

  return GALLERY_ITEMS.map((item, albumIdx) => {
    const related = (byCategory.get(item.category) ?? []).filter(
      (r) => r.id !== item.id
    );
    const slides: AlbumSlide[] = [
      {
        src: item.image,
        caption: `${item.title} — Cover`,
        isVideo: item.mediaType === "Reel",
      },
      ...related.map((r) => ({
        src: r.image,
        caption: r.title,
        isVideo: r.mediaType === "Reel",
      })),
    ];

    const used = new Set(slides.map((s) => s.src));
    let poolIdx = albumIdx;
    while (slides.length < 5) {
      const candidate = EXTRA_GALLERY_POOL[poolIdx % EXTRA_GALLERY_POOL.length];
      poolIdx += 1;
      if (!used.has(candidate)) {
        used.add(candidate);
        slides.push({
          src: candidate,
          caption: `${item.title} — Shot ${slides.length + 1}`,
        });
      }
      if (poolIdx > albumIdx + EXTRA_GALLERY_POOL.length * 2) break;
    }

    return {
      id: item.id,
      title: item.title,
      category: item.category,
      pilot: item.pilot,
      location: item.location,
      cover: item.image,
      hasReel: item.mediaType === "Reel",
      slides,
    };
  });
}

const DEMO_ALBUMS = buildDemoAlbums();

export default function SquadronGalleryPage() {
  const [cat, setCat] = useState<(typeof CATEGORIES)[number]>("All");
  const [page, setPage] = useState(1);
  const [liveAlbums, setLiveAlbums] = useState<GalleryAlbum[] | null>(null);
  const [activeAlbum, setActiveAlbum] = useState<GalleryAlbum | null>(null);
  const [slideIndex, setSlideIndex] = useState(0);

  useEffect(() => {
    if (!isSupabaseConfigured()) return;
    const supabase = createClient();

    supabase
      .from("gallery_items")
      .select("*")
      .order("created_at", { ascending: false })
      .then(async ({ data }) => {
        if (!data || data.length === 0) return;

        const pilotIds = Array.from(
          new Set(
            (data as DbGalleryItem[])
              .map((g) => g.pilot_id)
              .filter(Boolean) as string[]
          )
        );
        const pilotMap = new Map<string, string>();
        if (pilotIds.length > 0) {
          const { data: pilots } = await supabase
            .from("public_pilots")
            .select("id, callsign")
            .in("id", pilotIds);
          for (const p of (pilots ?? []) as { id: string; callsign: string }[]) {
            pilotMap.set(p.id, `@${p.callsign}`);
          }
        }

        // Group items by album_name (or treat each item as its own album with media_urls[])
        const grouped = new Map<string, GalleryAlbum>();
        for (const g of data as DbGalleryItem[]) {
          const key = g.album_name?.trim() || g.id;
          const pilotLabel =
            (g.pilot_id && pilotMap.get(g.pilot_id)) || "Throttle Warriors";
          const extraUrls = Array.isArray(g.media_urls) ? g.media_urls : [];
          const primaryUrl = g.thumbnail_url || g.media_url || "/images/gallery/image_1.png";
          const itemSlides: AlbumSlide[] = [
            { src: primaryUrl, caption: g.title, isVideo: g.media_type === "video" },
            ...extraUrls
              .filter((u) => u && u !== primaryUrl)
              .map((u, idx) => ({
                src: u,
                caption: `${g.title} — Photo ${idx + 2}`,
              })),
          ];

          const existing = grouped.get(key);
          if (existing) {
            existing.slides.push(...itemSlides);
            existing.hasReel = existing.hasReel || g.media_type === "video";
          } else {
            grouped.set(key, {
              id: key,
              title: g.album_name?.trim() || g.title,
              category: g.category,
              pilot: pilotLabel,
              location: "Indonesia",
              cover: primaryUrl,
              hasReel: g.media_type === "video",
              slides: itemSlides,
            });
          }
        }

        setLiveAlbums(Array.from(grouped.values()));
      });
  }, []);

  // Keyboard navigation for album lightbox
  useEffect(() => {
    if (!activeAlbum) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setActiveAlbum(null);
      } else if (e.key === "ArrowRight") {
        setSlideIndex((i) => (i + 1) % activeAlbum.slides.length);
      } else if (e.key === "ArrowLeft") {
        setSlideIndex(
          (i) => (i - 1 + activeAlbum.slides.length) % activeAlbum.slides.length
        );
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeAlbum]);

  const albums = liveAlbums ?? DEMO_ALBUMS;

  // Auto-open album when navigated with ?album=<id-or-name> (e.g. from Homepage)
  useEffect(() => {
    if (typeof window === "undefined") return;
    const target = new URLSearchParams(window.location.search).get("album");
    if (!target) return;
    const needle = target.trim().toLowerCase();
    const match = albums.find(
      (a) => a.id.toLowerCase() === needle || a.title.toLowerCase() === needle
    );
    if (match) {
      setActiveAlbum(match);
      setSlideIndex(0);
    }
  }, [albums]);
  const filtered = useMemo(
    () =>
      cat === "All"
        ? albums
        : albums.filter((a) => a.category.toLowerCase() === cat.toLowerCase()),
    [albums, cat]
  );
  const totalPages = Math.max(1, Math.ceil(filtered.length / ALBUMS_PER_PAGE));
  const currentPage = Math.min(page, totalPages);
  const paginated = useMemo(
    () =>
      filtered.slice(
        (currentPage - 1) * ALBUMS_PER_PAGE,
        currentPage * ALBUMS_PER_PAGE
      ),
    [filtered, currentPage]
  );

  const openAlbum = (album: GalleryAlbum) => {
    setActiveAlbum(album);
    setSlideIndex(0);
  };

  const currentSlide = activeAlbum?.slides[slideIndex];

  return (
    <div className="min-h-screen flex flex-col bg-surface">
      <Navbar />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 lg:px-6 py-10 flex flex-col gap-8">
        <div className="border-b border-outline pb-6 flex flex-col gap-1">
          <h1 className="font-headline text-display-md-mobile lg:text-display-md uppercase text-on-surface">
            SQUADRON GALLERY
          </h1>
          <p className="text-sm text-on-surface-muted">
            Flight albums, night race photography, and rig showcases from Throttle Warriors pilots.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {CATEGORIES.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => {
                setCat(c);
                setPage(1);
              }}
              className={cn(
                "px-4 py-2 rounded text-xs font-semibold uppercase tracking-wider cursor-pointer transition-colors",
                cat === c
                  ? "bg-primary text-on-primary"
                  : "bg-surface-container border border-outline text-on-surface-muted hover:text-on-surface"
              )}
            >
              {c}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {paginated.map((album) => (
            <button
              key={album.id}
              type="button"
              onClick={() => openAlbum(album)}
              className="group text-left rounded-md bg-surface-container border border-outline hover:border-secondary overflow-hidden flex flex-col transition-colors cursor-pointer"
            >
              <div className="relative aspect-video w-full bg-surface-deep overflow-hidden border-b border-outline">
                <Image
                  src={album.cover}
                  alt={album.title}
                  fill
                  sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                  unoptimized={album.cover.startsWith("http")}
                  className="object-cover group-hover:scale-105 transition-transform duration-300"
                />
                {album.hasReel && (
                  <span className="absolute inset-0 flex items-center justify-center bg-black/25">
                    <span className="w-11 h-11 rounded-full bg-primary/90 text-on-primary inline-flex items-center justify-center">
                      <Play className="w-5 h-5 fill-current ml-0.5" />
                    </span>
                  </span>
                )}
                <span className="absolute top-3 left-3 px-2 py-0.5 rounded-sm bg-surface-deep/90 border border-outline-strong text-[11px] font-semibold uppercase text-on-surface">
                  {album.category}
                </span>
                <span className="absolute top-3 right-3 inline-flex items-center gap-1 px-2 py-0.5 rounded-sm bg-black/80 border border-outline-strong text-[11px] font-semibold text-white tabular-nums">
                  <Images className="w-3 h-3 text-primary" />
                  {album.slides.length} {album.slides.length === 1 ? "Item" : "Items"}
                </span>
              </div>
              <div className="p-4 flex items-center justify-between gap-2 w-full">
                <div className="min-w-0">
                  <h2 className="text-sm font-semibold text-on-surface truncate">
                    {album.title}
                  </h2>
                  <p className="text-xs text-on-surface-muted">
                    {album.pilot} • {album.location}
                  </p>
                </div>
                <span className="text-[11px] font-semibold uppercase text-primary shrink-0">
                  Open Album
                </span>
              </div>
            </button>
          ))}
        </div>

        <Pagination
          currentPage={currentPage}
          totalItems={filtered.length}
          pageSize={ALBUMS_PER_PAGE}
          onPageChange={setPage}
        />
      </main>

      {/* Album Lightbox Modal */}
      {activeAlbum && currentSlide && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={activeAlbum.title}
          className="fixed inset-0 z-50 bg-black/90 backdrop-blur-xs flex flex-col justify-between p-4 lg:p-8"
        >
          {/* Header */}
          <div className="flex items-center justify-between gap-4 max-w-6xl w-full mx-auto">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 rounded-sm bg-primary text-on-primary text-[11px] font-semibold uppercase">
                  {activeAlbum.category}
                </span>
                <span className="text-xs text-on-surface-muted tabular-nums">
                  {slideIndex + 1} / {activeAlbum.slides.length}
                </span>
              </div>
              <h2 className="font-headline text-headline-md uppercase text-white truncate mt-1">
                {activeAlbum.title}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setActiveAlbum(null)}
              aria-label="Close album viewer"
              className="w-10 h-10 rounded border border-outline-strong bg-surface-container text-on-surface hover:border-primary inline-flex items-center justify-center cursor-pointer shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Main Slide */}
          <div className="relative flex-1 flex items-center justify-center max-w-6xl w-full mx-auto my-4 min-h-0">
            {activeAlbum.slides.length > 1 && (
              <button
                type="button"
                aria-label="Previous photo"
                onClick={() =>
                  setSlideIndex(
                    (i) => (i - 1 + activeAlbum.slides.length) % activeAlbum.slides.length
                  )
                }
                className="absolute left-2 z-10 w-10 h-10 rounded-full bg-black/70 border border-outline-strong text-white hover:border-primary inline-flex items-center justify-center cursor-pointer"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
            )}

            <div className="relative w-full h-full max-h-[65vh] rounded-md overflow-hidden border border-outline bg-surface-deep">
              <Image
                src={currentSlide.src}
                alt={currentSlide.caption}
                fill
                sizes="(max-width: 1200px) 100vw, 1100px"
                unoptimized={currentSlide.src.startsWith("http")}
                className="object-contain"
              />
              {currentSlide.isVideo && (
                <span className="absolute bottom-3 left-3 inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-primary text-on-primary text-xs font-semibold uppercase">
                  <Play className="w-3.5 h-3.5 fill-current" />
                  Reel Preview
                </span>
              )}
            </div>

            {activeAlbum.slides.length > 1 && (
              <button
                type="button"
                aria-label="Next photo"
                onClick={() =>
                  setSlideIndex((i) => (i + 1) % activeAlbum.slides.length)
                }
                className="absolute right-2 z-10 w-10 h-10 rounded-full bg-black/70 border border-outline-strong text-white hover:border-primary inline-flex items-center justify-center cursor-pointer"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            )}
          </div>

          {/* Caption & Thumbnails */}
          <div className="max-w-6xl w-full mx-auto flex flex-col gap-3">
            <p className="text-center text-sm text-on-surface-muted">
              {currentSlide.caption} • {activeAlbum.pilot}
            </p>
            {activeAlbum.slides.length > 1 && (
              <div className="flex items-center justify-center gap-2 overflow-x-auto pb-1">
                {activeAlbum.slides.map((s, idx) => (
                  <button
                    key={`${s.src}-${idx}`}
                    type="button"
                    onClick={() => setSlideIndex(idx)}
                    aria-label={`View photo ${idx + 1}`}
                    className={cn(
                      "relative w-20 h-12 rounded overflow-hidden border-2 shrink-0 cursor-pointer transition-colors",
                      idx === slideIndex
                        ? "border-primary"
                        : "border-outline opacity-60 hover:opacity-100"
                    )}
                  >
                    <Image
                      src={s.src}
                      alt={s.caption}
                      fill
                      sizes="80px"
                      unoptimized={s.src.startsWith("http")}
                      className="object-cover"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      <Footer />
    </div>
  );
}

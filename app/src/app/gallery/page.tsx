"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { Play } from "lucide-react";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { GALLERY_ITEMS } from "@/data/mock-data";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { cn } from "@/lib/utils";
import type { GalleryItem as DbGalleryItem } from "@/types/database";

const CATEGORIES = ["All", "Freestyle", "Racing", "Cinelifter", "Events"] as const;

interface DisplayGalleryItem {
  id: string;
  title: string;
  category: string;
  pilot: string;
  location: string;
  mediaType: "Photo" | "Reel";
  image: string;
}

export default function SquadronGalleryPage() {
  const [cat, setCat] = useState<(typeof CATEGORIES)[number]>("All");
  const [liveItems, setLiveItems] = useState<DisplayGalleryItem[] | null>(null);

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
          new Set((data as DbGalleryItem[]).map((g) => g.pilot_id).filter(Boolean) as string[])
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

        setLiveItems(
          (data as DbGalleryItem[]).map((g) => ({
            id: g.id,
            title: g.title,
            category: g.category,
            pilot: (g.pilot_id && pilotMap.get(g.pilot_id)) || "Throttle Warriors",
            location: "Indonesia",
            mediaType: g.media_type === "video" ? "Reel" : "Photo",
            image: g.thumbnail_url || g.media_url || "/images/gallery/image_1.png",
          }))
        );
      });
  }, []);

  const items: DisplayGalleryItem[] = liveItems ?? GALLERY_ITEMS;
  const filtered =
    cat === "All"
      ? items
      : items.filter((item) => item.category.toLowerCase() === cat.toLowerCase());

  return (
    <div className="min-h-screen flex flex-col bg-surface">
      <Navbar />

      <main className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-4 lg:px-6 py-6 sm:py-10 flex flex-col gap-6 sm:gap-8">
        <div className="border-b border-outline pb-6 flex flex-col gap-1">
          <h1 className="font-headline text-display-md-mobile lg:text-display-md uppercase text-on-surface">
            SQUADRON GALLERY
          </h1>
          <p className="text-sm text-on-surface-muted">
            Flight reels, night race photography, and rig showcases from Throttle Warriors pilots.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {CATEGORIES.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCat(c)}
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

        <div className="grid grid-cols-2 gap-3 sm:gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((item) => (
            <article
              key={item.id}
              className="group rounded-md bg-surface-container border border-outline hover:border-secondary overflow-hidden flex flex-col transition-colors"
            >
              <div className="relative aspect-video bg-surface-deep overflow-hidden border-b border-outline">
                <Image
                  src={item.image}
                  alt={item.title}
                  fill
                  sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                  unoptimized={item.image.startsWith("http")}
                  className="object-cover group-hover:scale-105 transition-transform duration-300"
                />
                {item.mediaType === "Reel" && (
                  <span className="absolute inset-0 flex items-center justify-center bg-black/25">
                    <span className="w-11 h-11 rounded-full bg-primary/90 text-on-primary inline-flex items-center justify-center">
                      <Play className="w-5 h-5 fill-current ml-0.5" />
                    </span>
                  </span>
                )}
                <span className="absolute top-3 left-3 px-2 py-0.5 rounded-sm bg-surface-deep/90 border border-outline-strong text-[11px] font-semibold uppercase">
                  {item.category}
                </span>
              </div>
              <div className="p-3 sm:p-4 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <h2 className="text-sm font-semibold text-on-surface truncate">
                    {item.title}
                  </h2>
                  <p className="text-xs text-on-surface-muted">
                    {item.pilot} • {item.location}
                  </p>
                </div>
                <span className="text-[11px] font-semibold uppercase text-on-surface-muted">
                  {item.mediaType}
                </span>
              </div>
            </article>
          ))}
        </div>
      </main>

      <Footer />
    </div>
  );
}

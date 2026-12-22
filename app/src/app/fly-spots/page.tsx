"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { Clock, MapPin } from "lucide-react";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { FLY_SPOTS } from "@/data/mock-data";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { cn } from "@/lib/utils";
import type { FlySpot as DbFlySpot } from "@/types/database";

const SPOT_TYPES = ["All", "Bando", "Indoor Arena", "Mountain Ridge", "Open Field"] as const;

interface DisplaySpot {
  id: string;
  name: string;
  city: string;
  type: string;
  difficulty: string;
  access: string;
  description: string;
  image: string;
  bestTime: string;
}

export default function FlySpotsPage() {
  const [typeFilter, setTypeFilter] = useState<(typeof SPOT_TYPES)[number]>("All");
  const [liveSpots, setLiveSpots] = useState<DisplaySpot[] | null>(null);

  useEffect(() => {
    if (!isSupabaseConfigured()) return;
    const supabase = createClient();
    supabase
      .from("fly_spots")
      .select("*")
      .eq("is_published", true)
      .order("created_at", { ascending: false })
      .then(({ data }) => {
        if (!data || data.length === 0) return;
        setLiveSpots(
          (data as DbFlySpot[]).map((s) => ({
            id: s.id,
            name: s.name,
            city: s.city,
            type: s.spot_type || "Open Field",
            difficulty: "Intermediate",
            access: "Public",
            description: s.description || "Spot FPV komunitas Throttle Warriors.",
            image: s.cover_image || "/images/spots/image_1.png",
            bestTime: s.safety_notes || "Pagi / Sore",
          }))
        );
      });
  }, []);

  const spots: DisplaySpot[] = liveSpots ?? FLY_SPOTS;
  const filtered =
    typeFilter === "All"
      ? spots
      : spots.filter((spot) => spot.type.toLowerCase() === typeFilter.toLowerCase());

  return (
    <div className="min-h-screen flex flex-col bg-surface">
      <Navbar />

      <main className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-4 lg:px-6 py-6 sm:py-10 flex flex-col gap-6 sm:gap-8">
        <div className="border-b border-outline pb-6 flex flex-col gap-1">
          <h1 className="font-headline text-display-md-mobile lg:text-display-md uppercase text-on-surface">
            FLY SPOTS DIRECTORY
          </h1>
          <p className="text-sm text-on-surface-muted">
            Community-verified FPV locations across Indonesia with difficulty ratings and access notes.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {SPOT_TYPES.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTypeFilter(t)}
              className={cn(
                "px-4 py-2 rounded text-xs font-semibold uppercase tracking-wider cursor-pointer transition-colors",
                typeFilter === t
                  ? "bg-primary text-on-primary"
                  : "bg-surface-container border border-outline text-on-surface-muted hover:text-on-surface"
              )}
            >
              {t}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-3 sm:gap-6 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((spot) => (
            <article
              key={spot.id}
              className="rounded-md bg-surface-container border border-outline hover:border-outline-strong overflow-hidden flex flex-col transition-colors"
            >
              <div className="relative aspect-video bg-surface-deep border-b border-outline">
                <Image
                  src={spot.image}
                  alt={spot.name}
                  fill
                  sizes="(max-width: 768px) 100vw, 33vw"
                  unoptimized={spot.image.startsWith("http")}
                  className="object-cover"
                />
                <span className="absolute top-3 left-3 px-2 py-1 rounded-sm bg-secondary text-on-secondary text-xs font-semibold uppercase">
                  {spot.type}
                </span>
                <span
                  className={cn(
                    "absolute top-3 right-3 px-2 py-1 rounded-sm text-xs font-semibold uppercase",
                    spot.difficulty === "Pro"
                      ? "bg-primary text-on-primary"
                      : "bg-surface-deep/90 border border-outline-strong text-on-surface"
                  )}
                >
                  {spot.difficulty}
                </span>
              </div>

              <div className="p-3 sm:p-5 flex flex-col gap-2 flex-1">
                <h2 className="font-headline text-headline-md uppercase text-on-surface">
                  {spot.name}
                </h2>
                <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase text-on-surface-muted">
                  <MapPin className="w-3.5 h-3.5 text-primary" />
                  {spot.city} • {spot.access}
                </p>
                <p className="text-sm text-on-surface-muted leading-5 pt-1">
                  {spot.description}
                </p>
              </div>

              <div className="px-5 py-3 border-t border-outline flex items-center gap-2 text-xs text-on-surface-muted">
                <Clock className="w-3.5 h-3.5" />
                <span>Best window: {spot.bestTime}</span>
              </div>
            </article>
          ))}
        </div>
      </main>

      <Footer />
    </div>
  );
}

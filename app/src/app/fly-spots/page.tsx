"use client";

import { useState } from "react";
import Image from "next/image";
import { Clock, MapPin } from "lucide-react";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { FLY_SPOTS } from "@/data/mock-data";
import { cn } from "@/lib/utils";

const SPOT_TYPES = ["All", "Bando", "Indoor Arena", "Mountain Ridge", "Open Field"] as const;

export default function FlySpotsPage() {
  const [typeFilter, setTypeFilter] = useState<(typeof SPOT_TYPES)[number]>("All");
  const filtered =
    typeFilter === "All"
      ? FLY_SPOTS
      : FLY_SPOTS.filter((spot) => spot.type === typeFilter);

  return (
    <div className="min-h-screen flex flex-col bg-surface">
      <Navbar />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 lg:px-6 py-10 flex flex-col gap-8">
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

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((spot) => (
            <article
              key={spot.id}
              className="rounded-md bg-surface-container border border-outline hover:border-outline-strong overflow-hidden flex flex-col transition-colors"
            >
              <div className="relative aspect-video bg-surface-deep border-b border-outline">
                <Image src={spot.image} alt={spot.name} fill sizes="(max-width: 768px) 100vw, 33vw" className="object-cover" />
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

              <div className="p-5 flex flex-col gap-2 flex-1">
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

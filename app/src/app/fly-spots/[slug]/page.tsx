import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  Clock,
  ExternalLink,
  MapPin,
  ShieldAlert,
} from "lucide-react";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { FLY_SPOTS } from "@/data/mock-data";
import {
  resolveFlySpotExternalMapUrl,
  resolveFlySpotMapEmbed,
} from "@/lib/maps";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import type { FlySpot } from "@/types/database";

export const dynamic = "force-dynamic";

interface SpotDetail {
  slug: string;
  name: string;
  city: string;
  spotType: string;
  difficulty: string;
  accessType: string;
  bestTime: string;
  coordinates: string | null;
  mapEmbedUrl: string | null;
  description: string;
  safetyNotes: string;
  coverImage: string;
}

async function loadSpot(slug: string): Promise<SpotDetail | null> {
  if (isSupabaseConfigured()) {
    try {
      const supabase = await createClient();
      const { data } = await supabase
        .from("fly_spots")
        .select("*")
        .eq("slug", slug)
        .maybeSingle();

      if (data) {
        const s = data as FlySpot;
        return {
          slug: s.slug,
          name: s.name,
          city: s.city,
          spotType: s.spot_type || "Open Field",
          difficulty: s.difficulty || "Intermediate",
          accessType: s.access_type || "Public",
          bestTime: s.best_time || "Pagi / Sore WIB",
          coordinates: s.coordinates,
          mapEmbedUrl: s.map_embed_url ?? null,
          description:
            s.description || "Lokasi terbang FPV komunitas Throttle Warriors.",
          safetyNotes:
            s.safety_notes ||
            "Pastikan fail-safe aktif, hindari kerumunan, dan patuhi regulasi ruang udara setempat.",
          coverImage: s.cover_image || "/images/spots/image_1.png",
        };
      }
    } catch {
      // fall through to demo spots
    }
  }

  const demo = FLY_SPOTS.find((s) => s.id === slug);
  if (!demo) return null;
  return {
    slug: demo.id,
    name: demo.name,
    city: demo.city,
    spotType: demo.type,
    difficulty: demo.difficulty,
    accessType: demo.access,
    bestTime: demo.bestTime,
    coordinates: null,
    mapEmbedUrl: null,
    description: demo.description,
    safetyNotes:
      "Pastikan fail-safe aktif, hindari kerumunan, dan patuhi regulasi ruang udara setempat.",
    coverImage: demo.image,
  };
}

export default async function FlySpotDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const spot = await loadSpot(slug);
  if (!spot) notFound();

  const embedSrc = resolveFlySpotMapEmbed({
    mapEmbedUrl: spot.mapEmbedUrl,
    coordinates: spot.coordinates,
    name: spot.name,
    city: spot.city,
  });

  const externalMapUrl = resolveFlySpotExternalMapUrl({
    coordinates: spot.coordinates,
    name: spot.name,
    city: spot.city,
  });

  return (
    <div className="min-h-screen flex flex-col bg-surface">
      <Navbar />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 lg:px-6 py-8 lg:py-12 flex flex-col gap-8">
        <Link
          href="/fly-spots"
          className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-on-surface-muted hover:text-on-surface w-fit"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Fly Spots
        </Link>

        {/* Hero Header */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-7 flex flex-col gap-6">
            <div className="relative aspect-video rounded-md overflow-hidden border border-outline bg-surface-deep">
              <Image
                src={spot.coverImage}
                alt={spot.name}
                fill
                priority
                sizes="(max-width: 1024px) 100vw, 58vw"
                unoptimized={spot.coverImage.startsWith("http")}
                className="object-cover"
              />
              <span className="absolute top-4 left-4 px-2.5 py-1 rounded-sm bg-secondary text-on-secondary text-xs font-semibold uppercase">
                {spot.spotType}
              </span>
            </div>

            {/* Interactive Google Map Embed */}
            <div className="rounded-md overflow-hidden border border-outline bg-surface-container">
              <div className="px-5 py-3 border-b border-outline flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-on-surface">
                  <MapPin className="w-4 h-4 text-primary" />
                  Location Map
                </span>
                <a
                  href={externalMapUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-primary hover:underline"
                >
                  Open in Google Maps
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
              <iframe
                title={`Peta lokasi ${spot.name}`}
                src={embedSrc}
                className="w-full h-80 lg:h-96 border-0 bg-surface-deep"
                loading="lazy"
                allowFullScreen
                referrerPolicy="no-referrer-when-downgrade"
              />
            </div>
          </div>

          {/* Right Info Sidebar */}
          <aside className="lg:col-span-5 flex flex-col gap-6 lg:sticky lg:top-24">
            <div className="rounded-md bg-surface-container border border-outline p-6 flex flex-col gap-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-sm bg-primary text-on-primary text-xs font-semibold uppercase">
                  {spot.difficulty}
                </span>
                <span className="px-2.5 py-0.5 rounded-sm bg-surface border border-outline-strong text-xs font-semibold uppercase text-on-surface">
                  {spot.accessType}
                </span>
              </div>

              <h1 className="font-headline text-display-md-mobile lg:text-headline-lg uppercase text-on-surface">
                {spot.name}
              </h1>

              <div className="flex flex-col gap-2 text-sm text-on-surface-muted border-y border-outline py-4">
                <p className="inline-flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-primary shrink-0" />
                  <span className="text-on-surface">{spot.city}</span>
                  {spot.coordinates && (
                    <span className="font-mono text-xs tabular-nums">
                      ({spot.coordinates})
                    </span>
                  )}
                </p>
                <p className="inline-flex items-center gap-2">
                  <Clock className="w-4 h-4 text-primary shrink-0" />
                  <span>Best Window: {spot.bestTime}</span>
                </p>
              </div>

              <div className="flex flex-col gap-2">
                <h2 className="font-headline text-headline-sm uppercase text-on-surface">
                  Spot Overview
                </h2>
                <p className="text-sm text-on-surface-muted leading-6">
                  {spot.description}
                </p>
              </div>
            </div>

            <div className="rounded-md bg-surface-container border border-primary/50 p-5 flex flex-col gap-2">
              <h2 className="inline-flex items-center gap-2 font-headline text-headline-sm uppercase text-primary">
                <ShieldAlert className="w-4 h-4" />
                Safety &amp; Access Notes
              </h2>
              <p className="text-sm text-on-surface-muted leading-6">
                {spot.safetyNotes}
              </p>
            </div>
          </aside>
        </section>
      </main>

      <Footer />
    </div>
  );
}

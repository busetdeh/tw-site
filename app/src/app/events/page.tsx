import Link from "next/link";
import Image from "next/image";
import { Calendar, MapPin, Trophy, Users } from "lucide-react";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { NewsBlog } from "@/components/news/news-blog";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { getPublishedNews } from "@/lib/news";
import { formatRupiah } from "@/lib/utils";
import type { EventItem } from "@/types/database";

export const dynamic = "force-dynamic";

const PODIUM = [
  { pos: "P1", pilot: "@RYUSPEED", city: "Surabaya", lap: "18.42s", system: "HDZero" },
  { pos: "P2", pilot: "@KAZEFPV", city: "Bandung", lap: "18.89s", system: "HDZero" },
  { pos: "P3", pilot: "@VORTEXFPV", city: "Bandung", lap: "19.14s", system: "DJI O3" },
];

function formatEventDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

async function getPublishedEvents(): Promise<EventItem[]> {
  if (!isSupabaseConfigured()) return [];
  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("events")
      .select("*")
      .eq("is_published", true)
      .order("event_date", { ascending: true });
    if (error || !data) return [];
    return data as EventItem[];
  } catch {
    return [];
  }
}

export default async function EventsPage() {
  const [publishedEvents, newsPosts] = await Promise.all([
    getPublishedEvents(),
    getPublishedNews(),
  ]);

  return (
    <div className="min-h-screen flex flex-col bg-surface">
      <Navbar />

      <main className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-4 lg:px-6 py-6 sm:py-10 flex flex-col gap-8 sm:gap-12">
        {/* Live Published Events Schedule from Admin Dashboard */}
        {publishedEvents.length > 0 && (
          <section className="flex flex-col gap-6">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-outline pb-4">
              <div className="flex flex-col gap-1">
                <span className="inline-flex w-fit px-2 py-0.5 rounded-sm bg-primary text-on-primary text-xs font-semibold uppercase tracking-wider">
                  Jadwal Resmi Terbaru
                </span>
                <h1 className="font-headline text-display-md-mobile lg:text-display-md uppercase text-on-surface">
                  UPCOMING EVENTS
                </h1>
              </div>
              <span className="text-xs font-semibold uppercase tracking-wider text-on-surface-muted tabular-nums">
                {publishedEvents.length} Event Aktif
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:gap-6 md:grid-cols-2 lg:grid-cols-3 items-stretch">
              {publishedEvents.map((ev) => {
                const cover = ev.cover_image || "/images/events/image_1.png";
                return (
                  <article
                    key={ev.id}
                    className="h-full bg-surface-container border border-outline hover:border-outline-strong rounded-md overflow-hidden flex flex-col transition-colors"
                  >
                    <div className="relative aspect-video bg-surface-deep border-b border-outline overflow-hidden">
                      <Image
                        src={cover}
                        alt={ev.title}
                        fill
                        sizes="(max-width: 768px) 100vw, 33vw"
                        unoptimized={cover.startsWith("http")}
                        className="object-cover"
                      />
                      <span className="absolute top-3 left-3 px-2 py-0.5 rounded-sm bg-primary text-on-primary text-[11px] font-bold uppercase tracking-wider">
                        {ev.category}
                      </span>
                    </div>

                    <div className="p-3 sm:p-5 flex flex-col gap-2 flex-1">
                      <h2 className="font-headline text-headline-sm uppercase text-on-surface">
                        {ev.title}
                      </h2>
                      <p className="inline-flex items-center gap-1.5 text-xs text-on-surface-muted tabular-nums">
                        <Calendar className="w-3.5 h-3.5 text-primary shrink-0" />
                        {formatEventDate(ev.event_date)} WIB
                      </p>
                      <p className="inline-flex items-center gap-1.5 text-xs text-on-surface-muted">
                        <MapPin className="w-3.5 h-3.5 text-primary shrink-0" />
                        {ev.location}
                        {ev.city ? `, ${ev.city}` : ""}
                      </p>
                      {ev.description && (
                        <p className="text-xs text-on-surface-muted line-clamp-2 pt-1">
                          {ev.description}
                        </p>
                      )}
                    </div>

                    <div className="px-5 py-3 border-t border-outline flex items-center justify-between gap-2">
                      <div className="flex flex-col">
                        <span className="text-sm font-semibold text-on-surface tabular-nums">
                          {ev.registration_fee > 0
                            ? formatRupiah(ev.registration_fee)
                            : "Gratis"}
                        </span>
                        {ev.max_participants && (
                          <span className="inline-flex items-center gap-1 text-[11px] text-on-surface-muted tabular-nums">
                            <Users className="w-3 h-3" />
                            Maks. {ev.max_participants} pilot
                          </span>
                        )}
                      </div>
                      <Link
                        href="/events/register"
                        className="px-3.5 py-2 rounded bg-primary hover:bg-primary-hover text-on-primary text-xs font-semibold uppercase tracking-wider transition-colors"
                      >
                        Daftar
                      </Link>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        )}

        {/* Featured Event Highlight Recap */}
        <section className="flex flex-col gap-10">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-outline pb-6">
            <div className="flex flex-col gap-2">
              <span className="inline-flex w-fit px-2 py-0.5 rounded-sm bg-surface-container border border-outline-strong text-on-surface text-xs font-semibold uppercase tracking-wider">
                Event Highlight Recap
              </span>
              {publishedEvents.length === 0 ? (
                <h1 className="font-headline text-display-md-mobile lg:text-display-lg uppercase text-on-surface">
                  TW NIGHT SERIES ROUND 1
                </h1>
              ) : (
                <h2 className="font-headline text-display-md-mobile lg:text-display-md uppercase text-on-surface">
                  TW NIGHT SERIES ROUND 1
                </h2>
              )}
              <p className="flex flex-wrap items-center gap-4 text-sm text-on-surface-muted">
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="w-4 h-4 text-primary" /> 12 Jan 2026
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="w-4 h-4 text-primary" /> PIK 2 Indoor Warehouse, Jakarta
                </span>
              </p>
            </div>
            <Link
              href="/events/register"
              className="inline-flex items-center justify-center px-5 py-3 rounded bg-primary hover:bg-primary-hover text-on-primary text-xs font-semibold uppercase tracking-wider self-start md:self-auto"
            >
              Register for Round 2
            </Link>
          </div>

          <div className="relative aspect-video rounded-md overflow-hidden border border-outline bg-surface-deep">
            <Image
              src="/images/events/image_1.png"
              alt="TW Night Series Round 1"
              fill
              priority
              sizes="100vw"
              className="object-cover"
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-7 flex flex-col gap-4">
              <h2 className="font-headline text-headline-md uppercase text-on-surface">
                Race Recap
              </h2>
              <p className="text-sm text-on-surface-muted leading-6">
                Forty-eight pilots across Jakarta, Bandung, and Surabaya pushed 120 heats under crimson LED gates. Broadcast live using the Throttle Warriors Pelican-cased Ground Station Streamer Pack with zero dropped frames.
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-2">
                {[2, 3, 4, 5, 6].map((n) => (
                  <div key={n} className="relative aspect-video rounded overflow-hidden border border-outline bg-surface-deep">
                    <Image src={`/images/events/image_${n}.png`} alt={`Event photo ${n}`} fill sizes="300px" className="object-cover" />
                  </div>
                ))}
              </div>
            </div>

            <aside className="lg:col-span-5 rounded-md bg-surface-container border border-outline p-6 flex flex-col gap-4 h-fit">
              <h2 className="inline-flex items-center gap-2 font-headline text-headline-md uppercase text-on-surface">
                <Trophy className="w-5 h-5 text-primary" />
                Pro Bracket Podium
              </h2>
              <div className="divide-y divide-outline">
                {PODIUM.map((r) => (
                  <div key={r.pos} className="py-3 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <span className="w-9 h-9 rounded-sm bg-primary/15 border border-primary/40 text-primary font-headline text-lg flex items-center justify-center">
                        {r.pos}
                      </span>
                      <div>
                        <p className="font-semibold text-sm text-on-surface">{r.pilot}</p>
                        <p className="text-xs text-on-surface-muted">{r.city} • {r.system}</p>
                      </div>
                    </div>
                    <span className="font-headline text-headline-sm tabular-nums text-on-surface">
                      {r.lap}
                    </span>
                  </div>
                ))}
              </div>
            </aside>
          </div>
        </section>
      </main>

      <NewsBlog posts={newsPosts} embedded />

      <Footer />
    </div>
  );
}

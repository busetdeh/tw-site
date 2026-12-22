import Link from "next/link";
import Image from "next/image";
import { Calendar, MapPin, Users } from "lucide-react";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { NewsBlog } from "@/components/news/news-blog";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { getPublishedNews } from "@/lib/news";
import { formatRupiah } from "@/lib/utils";
import type { EventItem } from "@/types/database";

export const dynamic = "force-dynamic";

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

      <main className="flex-1 flex flex-col">
        {/* Live Published Events Schedule from Admin Dashboard */}
        {publishedEvents.length > 0 && (
          <section className="max-w-7xl w-full mx-auto px-3 sm:px-4 lg:px-6 py-6 sm:py-10 flex flex-col gap-6">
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
                  <Link
                    key={ev.id}
                    href={`/events/register?event=${encodeURIComponent(ev.slug)}`}
                    className="group h-full bg-surface-container border border-outline hover:border-outline-strong rounded-md overflow-hidden flex flex-col transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  >
                    <div className="relative aspect-video bg-surface-deep border-b border-outline overflow-hidden">
                      <Image
                        src={cover}
                        alt={ev.title}
                        fill
                        sizes="(max-width: 768px) 100vw, 33vw"
                        unoptimized={cover.startsWith("http")}
                        className="object-cover transition-transform duration-300 ease-out group-hover:scale-105"
                      />
                      <span className="absolute top-3 left-3 px-2 py-0.5 rounded-sm bg-primary text-on-primary text-[11px] font-bold uppercase tracking-wider">
                        {ev.category}
                      </span>
                    </div>

                    <div className="p-3 sm:p-5 flex flex-col gap-2 flex-1">
                      <h2 className="font-headline text-headline-sm uppercase text-on-surface group-hover:text-primary transition-colors">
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
                      <span className="px-3.5 py-2 rounded bg-primary group-hover:bg-primary-hover text-on-primary text-xs font-semibold uppercase tracking-wider transition-colors">
                        Daftar
                      </span>
                    </div>
                  </Link>
                );
              })}
            </div>
          </section>
        )}

        <NewsBlog posts={newsPosts} embedded />
      </main>

      <Footer />
    </div>
  );
}

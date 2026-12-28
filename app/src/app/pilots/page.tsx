"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { BadgeCheck, Search } from "lucide-react";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { Pagination } from "@/components/ui/pagination";
import { PILOTS } from "@/data/mock-data";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { cn } from "@/lib/utils";

const SPECIALTIES = ["All", "Freestyle", "Racing", "Cinelifter", "Whoop"] as const;
const PILOTS_PER_PAGE = 9;

interface PilotCardItem {
  slug: string;
  callsign: string;
  fullName: string;
  city: string;
  specialty: string;
  avatar: string;
  verified: boolean;
  primaryRig: string;
  rigsCount: number;
  itemsForSale: number;
}

export default function PilotsDirectoryPage() {
  const [specialty, setSpecialty] = useState<(typeof SPECIALTIES)[number]>("All");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [livePilots, setLivePilots] = useState<PilotCardItem[] | null>(null);

  useEffect(() => {
    if (!isSupabaseConfigured()) return;
    const supabase = createClient();

    Promise.all([
      supabase.from("public_pilots").select("*").order("created_at", { ascending: false }),
      supabase.from("pilot_rigs").select("pilot_id, name, is_primary"),
      supabase
        .from("products")
        .select("seller_id")
        .eq("moderation_status", "approved")
        .eq("is_active", true),
    ]).then(([pilotsRes, rigsRes, prodsRes]) => {
      if (!pilotsRes.data || pilotsRes.data.length === 0) return;

      const rigsByPilot = new Map<string, { count: number; primary: string }>();
      for (const r of (rigsRes.data ?? []) as {
        pilot_id: string;
        name: string;
        is_primary: boolean;
      }[]) {
        const cur = rigsByPilot.get(r.pilot_id) ?? { count: 0, primary: "" };
        cur.count += 1;
        if (r.is_primary || !cur.primary) cur.primary = r.name;
        rigsByPilot.set(r.pilot_id, cur);
      }

      const saleCount = new Map<string, number>();
      for (const p of (prodsRes.data ?? []) as { seller_id: string }[]) {
        saleCount.set(p.seller_id, (saleCount.get(p.seller_id) ?? 0) + 1);
      }

      const mapped: PilotCardItem[] = (
        pilotsRes.data as {
          id: string;
          callsign: string;
          full_name: string | null;
          avatar_url: string | null;
          city_name: string | null;
          specialty: string | null;
          is_seller_verified: boolean;
          seller_type?: "pilot" | "store" | null;
        }[]
      )
        .filter((p) => p.seller_type !== "store")
        .map((p) => {
        const rigInfo = rigsByPilot.get(p.id);
        return {
          slug: p.callsign,
          callsign: `@${p.callsign.toUpperCase()}`,
          fullName: p.full_name || p.callsign,
          city: p.city_name || "Indonesia",
          specialty: p.specialty || "Freestyle",
          avatar: p.avatar_url || "/images/pilots/image_1.png",
          verified: p.is_seller_verified,
          primaryRig: rigInfo?.primary || "FPV Rig",
          rigsCount: rigInfo?.count ?? 0,
          itemsForSale: saleCount.get(p.id) ?? 0,
        };
      });

      setLivePilots(mapped);
    });
  }, []);

  const sourcePilots: PilotCardItem[] = livePilots ?? PILOTS;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return sourcePilots.filter((p) => {
      if (specialty !== "All" && !p.specialty.toLowerCase().includes(specialty.toLowerCase())) {
        return false;
      }
      if (
        q &&
        !p.callsign.toLowerCase().includes(q) &&
        !p.city.toLowerCase().includes(q) &&
        !p.fullName.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [sourcePilots, specialty, query]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PILOTS_PER_PAGE));
  const currentPage = Math.min(page, totalPages);
  const paginated = useMemo(
    () =>
      filtered.slice(
        (currentPage - 1) * PILOTS_PER_PAGE,
        currentPage * PILOTS_PER_PAGE
      ),
    [filtered, currentPage]
  );

  return (
    <div className="min-h-screen flex flex-col bg-surface">
      <Navbar />

      <main className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-4 lg:px-6 py-6 sm:py-10 flex flex-col gap-6 sm:gap-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-outline pb-6">
          <div className="flex flex-col gap-1">
            <h1 className="font-headline text-display-md-mobile lg:text-display-md uppercase text-on-surface">
              SQUADRON ROSTER
            </h1>
            <p className="text-sm text-on-surface-muted">
              Verified Throttle Warriors pilots sharing build specs and trusted spareparts.
            </p>
          </div>
          <Link
            href="/register"
            className="inline-flex items-center justify-center px-4 py-2.5 rounded bg-primary hover:bg-primary-hover text-on-primary text-xs font-semibold uppercase tracking-wider self-start md:self-auto"
          >
            Join Squadron Free
          </Link>
        </div>

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2">
            {SPECIALTIES.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => {
                  setSpecialty(s);
                  setPage(1);
                }}
                className={cn(
                  "px-4 py-2 rounded text-xs font-semibold uppercase tracking-wider transition-colors cursor-pointer",
                  specialty === s
                    ? "bg-primary text-on-primary"
                    : "bg-surface-container border border-outline text-on-surface-muted hover:text-on-surface"
                )}
              >
                {s}
              </button>
            ))}
          </div>

          <div className="relative w-full md:w-64">
            <Search className="w-4 h-4 text-on-surface-muted absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setPage(1);
              }}
              placeholder="Search callsign or city..."
              className="w-full rounded bg-surface-container border border-outline text-sm text-on-surface placeholder:text-on-surface-muted pl-9 pr-3 py-2 focus:border-secondary focus:ring-0"
            />
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="py-12 text-center rounded-md border border-outline bg-surface-container text-sm text-on-surface-muted">
            No pilots match your current filter.
          </div>
        ) : (
        <div className="grid grid-cols-2 gap-3 sm:gap-6 md:grid-cols-2 lg:grid-cols-3">
            {paginated.map((pilot) => (
              <Link
                key={pilot.slug}
                href={`/pilots/${pilot.slug}`}
                className="bg-surface-container border border-outline hover:border-secondary rounded-md p-3 sm:p-6 flex flex-col justify-between gap-4 sm:gap-5 transition-colors"
              >
                <div className="flex items-center gap-4">
                  <div className="relative w-16 h-16 rounded-md overflow-hidden border border-outline shrink-0 bg-surface-deep">
                    <Image
                      src={pilot.avatar}
                      alt={pilot.callsign}
                      fill
                      sizes="64px"
                      unoptimized={pilot.avatar.startsWith("http")}
                      className="object-cover"
                    />
                  </div>
                  <div className="min-w-0 flex flex-col gap-0.5">
                    <div className="flex items-center gap-1.5">
                      <h2 className="font-headline text-headline-md uppercase text-on-surface truncate">
                        {pilot.callsign}
                      </h2>
                      {pilot.verified && <BadgeCheck className="w-4 h-4 text-primary shrink-0" />}
                    </div>
                    <p className="text-[13px] text-on-surface-muted">
                      {pilot.city} • {pilot.specialty}
                    </p>
                  </div>
                </div>

                <div className="pt-3 border-t border-outline flex items-center justify-between gap-2 text-xs">
                  <span className="px-2 py-1 rounded-sm bg-tertiary border border-outline-strong font-semibold uppercase truncate max-w-[60%]">
                    {pilot.primaryRig}
                  </span>
                  <span className="text-on-surface-muted tabular-nums whitespace-nowrap">
                    {pilot.rigsCount} Rigs • {pilot.itemsForSale} Sale
                  </span>
                </div>
              </Link>
            ))}
          </div>
        )}

        <Pagination
          currentPage={currentPage}
          totalItems={filtered.length}
          pageSize={PILOTS_PER_PAGE}
          onPageChange={setPage}
        />
      </main>

      <Footer />
    </div>
  );
}

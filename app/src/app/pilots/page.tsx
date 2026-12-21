"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { BadgeCheck, Search } from "lucide-react";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { PILOTS } from "@/data/mock-data";
import { cn } from "@/lib/utils";

const SPECIALTIES = ["All", "Freestyle", "Racing", "Cinelifter", "Whoop"] as const;

export default function PilotsDirectoryPage() {
  const [specialty, setSpecialty] = useState<(typeof SPECIALTIES)[number]>("All");
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return PILOTS.filter((p) => {
      if (specialty !== "All" && p.specialty !== specialty) return false;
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
  }, [specialty, query]);

  return (
    <div className="min-h-screen flex flex-col bg-surface">
      <Navbar />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 lg:px-6 py-10 flex flex-col gap-8">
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
                onClick={() => setSpecialty(s)}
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
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search callsign or city..."
              className="w-full rounded bg-surface-container border border-outline text-sm text-on-surface placeholder:text-on-surface-muted pl-9 pr-3 py-2 focus:border-secondary focus:ring-0"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((pilot) => (
            <Link
              key={pilot.slug}
              href={`/pilots/${pilot.slug}`}
              className="bg-surface-container border border-outline hover:border-secondary rounded-md p-6 flex flex-col justify-between gap-5 transition-colors"
            >
              <div className="flex items-center gap-4">
                <div className="relative w-16 h-16 rounded-md overflow-hidden border border-outline shrink-0">
                  <Image src={pilot.avatar} alt={pilot.callsign} fill sizes="64px" className="object-cover" />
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
                <span className="px-2 py-1 rounded-sm bg-tertiary border border-outline-strong font-semibold uppercase">
                  {pilot.primaryRig}
                </span>
                <span className="text-on-surface-muted tabular-nums">
                  {pilot.rigsCount} Rigs • {pilot.itemsForSale} Sale
                </span>
              </div>
            </Link>
          ))}
        </div>
      </main>

      <Footer />
    </div>
  );
}

"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import type { MarketplaceItem, PilotRecord } from "@/data/mock-data";
import { cn, formatRupiah } from "@/lib/utils";

export function PilotProfileTabs({
  pilot,
  listings,
}: {
  pilot: PilotRecord;
  listings: MarketplaceItem[];
}) {
  const [tab, setTab] = useState<"rigs" | "lapak">("rigs");

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center gap-2 border-b border-outline pb-4">
        <button
          type="button"
          onClick={() => setTab("rigs")}
          className={cn(
            "px-4 py-2 rounded text-xs font-semibold uppercase tracking-wider cursor-pointer transition-colors",
            tab === "rigs"
              ? "bg-primary text-on-primary"
              : "bg-surface-container border border-outline text-on-surface-muted hover:text-on-surface"
          )}
        >
          Drone Rigs ({pilot.rigs.length})
        </button>
        <button
          type="button"
          onClick={() => setTab("lapak")}
          className={cn(
            "px-4 py-2 rounded text-xs font-semibold uppercase tracking-wider cursor-pointer transition-colors",
            tab === "lapak"
              ? "bg-primary text-on-primary"
              : "bg-surface-container border border-outline text-on-surface-muted hover:text-on-surface"
          )}
        >
          Items For Sale ({listings.length})
        </button>
      </div>

      {tab === "rigs" ? (
        pilot.rigs.length === 0 ? (
          <p className="text-sm text-on-surface-muted py-10 text-center rounded-md border border-outline bg-surface-container">
            No public rigs posted yet.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {pilot.rigs.map((rig) => (
              <article
                key={rig.name}
                className="rounded-md bg-surface-container border border-outline overflow-hidden flex flex-col"
              >
                <div className="relative aspect-video bg-surface-deep border-b border-outline">
                  <Image
                    src={rig.image}
                    alt={rig.name}
                    fill
                    sizes="(max-width: 768px) 100vw, 50vw"
                    unoptimized={rig.image.startsWith("http")}
                    className="object-cover"
                  />
                  <span className="absolute top-3 left-3 px-2 py-1 rounded-sm bg-secondary text-on-secondary text-xs font-semibold uppercase">
                    {rig.category}
                  </span>
                </div>
                <div className="p-5 flex flex-col gap-3">
                  <h3 className="font-headline text-headline-md uppercase text-on-surface">
                    {rig.name}
                  </h3>
                  <div className="divide-y divide-outline border border-outline rounded bg-surface">
                    {rig.specs.map((spec) => (
                      <div key={spec.label} className="grid grid-cols-2 px-3 py-2 text-xs">
                        <span className="text-on-surface-muted">{spec.label}</span>
                        <span className="text-on-surface text-right font-medium">{spec.value}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </article>
            ))}
          </div>
        )
      ) : listings.length === 0 ? (
        <p className="text-sm text-on-surface-muted py-10 text-center rounded-md border border-outline bg-surface-container">
          No active items listed by this pilot.
        </p>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {listings.map((item) => (
            <Link
              key={item.slug}
              href={`/shop/${item.slug}`}
              className="rounded-md bg-surface-container border border-outline hover:border-secondary overflow-hidden flex flex-col transition-colors"
            >
              <div className="relative aspect-square bg-surface-deep border-b border-outline">
                <Image
                  src={item.image}
                  alt={item.title}
                  fill
                  sizes="(max-width: 768px) 100vw, 33vw"
                  unoptimized={item.image.startsWith("http")}
                  className="object-cover"
                />
                <span className="absolute top-3 left-3 px-2 py-0.5 rounded-sm bg-tertiary border border-outline-strong text-xs font-semibold uppercase">
                  {item.condition}
                </span>
              </div>
              <div className="p-4 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <h3 className="text-sm font-semibold text-on-surface truncate">{item.title}</h3>
                  <p className="text-xs text-on-surface-muted">{item.originCity}</p>
                </div>
                <span className="text-sm font-semibold text-on-surface tabular-nums shrink-0">
                  {formatRupiah(item.price)}
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

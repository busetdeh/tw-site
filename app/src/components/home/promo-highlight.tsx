"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowRight, Check, Copy, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Promotion } from "@/types/database";

export function PromoHighlight({ promotions }: { promotions: Promotion[] }) {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  if (promotions.length === 0) return null;

  const isSingle = promotions.length === 1;

  return (
    <section
      aria-label="Highlight Promotions"
      className="py-10 border-b border-outline bg-surface"
    >
      <div className="max-w-7xl mx-auto px-4 lg:px-6 flex flex-col gap-5">
        <div
          className={cn(
            "grid gap-5",
            isSingle ? "grid-cols-1" : "grid-cols-1 md:grid-cols-2"
          )}
        >
          {promotions.map((promo) => (
            <article
              key={promo.id}
              className={cn(
                "group relative rounded-lg bg-surface-container border border-primary/50 overflow-hidden",
                isSingle && promo.image_url
                  ? "grid grid-cols-1 md:grid-cols-12"
                  : "flex flex-col"
              )}
            >
              {promo.image_url && (
                <div
                  className={cn(
                    "relative bg-surface-deep overflow-hidden border-outline",
                    isSingle
                      ? "aspect-video md:aspect-auto md:min-h-[240px] md:col-span-5 border-b md:border-b-0 md:border-r"
                      : "aspect-[21/9] border-b"
                  )}
                >
                  <Image
                    src={promo.image_url}
                    alt={promo.title}
                    fill
                    sizes={isSingle ? "(max-width: 768px) 100vw, 42vw" : "(max-width: 768px) 100vw, 50vw"}
                    unoptimized={promo.image_url.startsWith("http")}
                    className="object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                </div>
              )}

              <div
                className={cn(
                  "p-5 sm:p-6 flex flex-col justify-between gap-4 flex-1",
                  isSingle && promo.image_url && "md:col-span-7 md:p-8"
                )}
              >
                <div className="flex flex-col gap-2">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-sm bg-primary/15 border border-primary/40 text-primary text-[11px] font-bold uppercase tracking-wider w-fit">
                    <Sparkles className="w-3 h-3" />
                    {promo.badge_text || "PROMO"}
                  </span>
                  <h2 className="font-headline text-headline-md lg:text-headline-lg-mobile uppercase text-on-surface text-balance">
                    {promo.title}
                  </h2>
                  {promo.subtitle && (
                    <p className="text-sm text-on-surface-muted leading-6">
                      {promo.subtitle}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <Link
                    href={promo.cta_href || "/shop"}
                    className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded bg-primary hover:bg-primary-hover text-on-primary text-xs font-semibold uppercase tracking-wider transition-colors"
                  >
                    <span>{promo.cta_label || "Lihat Promo"}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>

                  {promo.promo_code && (
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard
                          ?.writeText(promo.promo_code || "")
                          .catch(() => {});
                        setCopiedId(promo.id);
                        setTimeout(() => setCopiedId(null), 1800);
                      }}
                      className="inline-flex items-center gap-2 px-3.5 py-2 rounded border border-dashed border-outline-strong hover:border-secondary bg-surface-deep text-xs font-mono font-bold text-on-surface cursor-pointer transition-colors"
                    >
                      <span>{promo.promo_code}</span>
                      {copiedId === promo.id ? (
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                      ) : (
                        <Copy className="w-3.5 h-3.5 text-on-surface-muted" />
                      )}
                    </button>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
